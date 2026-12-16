import { DomainError } from '../domain/errors.js';
import { verifyTicketToken } from '../lib/ticketToken.js';

export function createCheckinService({ repository, now = () => new Date(), ticketSecret }) {
  return {
    async scan({ actor, token, eventId }) {
      if (!actor || actor.role !== 'staff') {
        throw new DomainError('FORBIDDEN', 'Only staff accounts can scan tickets');
      }

      const { ref } = verifyTicketToken(token, ticketSecret);
      const booking = await repository.findBookingByReference(ref);
      if (!booking) {
        throw new DomainError('INVALID_TICKET', 'Ticket booking not found');
      }

      if (eventId && booking.eventId !== eventId) {
        throw new DomainError('INVALID_TICKET', 'Ticket is for a different event');
      }

      if (booking.status === 'cancelled' || booking.status === 'refunded' || booking.status === 'pending') {
        throw new DomainError('INVALID_STATE', `Ticket cannot be checked in (status: ${booking.status})`);
      }

      if (booking.status === 'checked_in' || booking.checkedInAt) {
        throw new DomainError('ALREADY_CHECKED_IN', `Ticket already checked in at ${booking.checkedInAt}`, {
          checkedInAt: booking.checkedInAt,
        });
      }

      const checkedInAt = now().toISOString();
      if (repository.checkInBookingAtomic) {
        const updated = await repository.checkInBookingAtomic(booking.id, checkedInAt);
        if (!updated) {
          const fresh = await repository.findBookingByReference(ref);
          throw new DomainError(
            'ALREADY_CHECKED_IN',
            `Ticket already checked in at ${fresh?.checkedInAt ?? checkedInAt}`,
            { checkedInAt: fresh?.checkedInAt ?? checkedInAt },
          );
        }
        return updated;
      }

      return repository.updateBooking({
        ...booking,
        status: 'checked_in',
        checkedInAt,
      });
    },
  };
}
