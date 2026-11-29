import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { createVenueEventsChecker, type VenueEventsChecker } from '../../events/index.js';
import { createTicketReader, type TicketReader } from '../../tickets/index.js';
import type { IVenueEventsChecker } from '../application/ports/venue-events-checker.js';

/** Adapter: implements Venues' IVenueEventsChecker port through Events' and Tickets' index.ts. */
export class EventsModuleChecker implements IVenueEventsChecker {
  private readonly checker: VenueEventsChecker;
  private readonly tickets: TicketReader;

  constructor(db: DbExecutorProvider) {
    this.checker = createVenueEventsChecker(db);
    this.tickets = createTicketReader(db);
  }

  hasScheduledEvents(venueId: string): Promise<boolean> {
    return this.checker.hasScheduledEvents(venueId);
  }

  async maxAllocatedTickets(venueId: string): Promise<number> {
    const eventIds = await this.checker.listScheduledEventIds(venueId);
    const totals = await this.tickets.sumLimitsByEvents(eventIds);
    return Math.max(0, ...totals.values());
  }
}
