/** Consumer-side port to Events (and their tickets) for venue invariants. */
export interface IVenueEventsChecker {
  /** ES-16: a venue with scheduled events cannot be deleted. */
  hasScheduledEvents(venueId: string): Promise<boolean>;
  /**
   * BUG-05: the largest sum of ticket limits over the venue's IN_PLANNING / ACTIVE
   * events (0 if none). Capacity may not be reduced below it.
   */
  maxAllocatedTickets(venueId: string): Promise<number>;
}
