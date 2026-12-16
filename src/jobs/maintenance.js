/**
 * Maintenance job: expires stale pending bookings and stale waitlist offers,
 * releasing their seats and offering freed seats to the next person in line.
 */
export async function runMaintenance({
  repository,
  waitlistService,
  now = () => new Date(),
  holdMs = 15 * 60 * 1000,
}) {
  const currentMs = now().getTime();
  const expiredBookings = (await repository.findExpiredPendingBookings?.(new Date(currentMs - holdMs).toISOString())) ?? [];

  for (const booking of expiredBookings) {
    await repository.releaseSeats(booking.tierId, booking.quantity);
    await repository.updateBooking({
      ...booking,
      status: 'cancelled',
      cancelledAt: new Date(currentMs).toISOString(),
    });
    if (waitlistService) {
      await waitlistService.offerNext({ tierId: booking.tierId });
    }
  }

  const expiredOffers = (await repository.findExpiredWaitlistOffers?.(new Date(currentMs).toISOString())) ?? [];
  for (const offer of expiredOffers) {
    await repository.updateWaitlistEntry({ ...offer, status: 'expired' });
    await repository.releaseSeats(offer.tierId, 1);
    if (waitlistService) {
      await waitlistService.offerNext({ tierId: offer.tierId });
    }
  }

  return {
    expiredBookingsCount: expiredBookings.length,
    expiredOffersCount: expiredOffers.length,
  };
}
