import { randomUUID } from 'node:crypto';
import { DomainError } from '../domain/errors.js';

const DEFAULT_OFFER_MS = 15 * 60 * 1000;

export function createWaitlistService({ repository, now = () => new Date(), offerWindowMs = DEFAULT_OFFER_MS }) {
  return {
    async join({ tierId, userId }) {
      if (!userId) throw new DomainError('UNAUTHORIZED', 'Login required');
      const tier = await repository.findTierById(tierId);
      if (!tier) throw new DomainError('NOT_FOUND', 'Ticket tier not found');

      if (tier.capacity - tier.sold > 0) {
        throw new DomainError('NOT_SOLD_OUT', 'Tickets are still available for this tier');
      }

      const existing = await repository.findActiveWaitlistEntry?.(tierId, userId);
      if (existing) {
        throw new DomainError('ALREADY_ON_WAITLIST', 'You are already on the waitlist for this tier');
      }

      const entry = {
        id: randomUUID(),
        tierId,
        userId,
        status: 'waiting',
        offerExpiresAt: null,
        createdAt: now().toISOString(),
      };
      return repository.createWaitlistEntry(entry);
    },

    async offerNext({ tierId }) {
      const next = await repository.findOldestWaitingEntry?.(tierId);
      if (!next) return null;

      await repository.reserveSeats(tierId, 1);
      const expiresAt = new Date(now().getTime() + offerWindowMs).toISOString();
      return repository.updateWaitlistEntry({
        ...next,
        status: 'offered',
        offerExpiresAt: expiresAt,
      });
    },

    async accept({ entryId, userId }) {
      if (!userId) throw new DomainError('UNAUTHORIZED', 'Login required');
      const entry = await repository.findWaitlistEntryById?.(entryId);
      if (!entry || entry.userId !== userId) {
        throw new DomainError('NOT_FOUND', 'Waitlist entry not found');
      }
      if (entry.status !== 'offered') {
        throw new DomainError('INVALID_STATE', 'This waitlist entry does not have an active offer');
      }
      if (new Date(entry.offerExpiresAt).getTime() < now().getTime()) {
        await repository.updateWaitlistEntry({ ...entry, status: 'expired' });
        await repository.releaseSeats(entry.tierId, 1);
        throw new DomainError('OFFER_EXPIRED', 'Waitlist offer has expired');
      }

      return repository.updateWaitlistEntry({ ...entry, status: 'accepted' });
    },
  };
}
