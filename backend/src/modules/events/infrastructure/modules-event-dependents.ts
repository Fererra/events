import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import {
  createEventRegistrationsChecker,
  type EventRegistrationsChecker,
} from '../../registrations/index.js';
import { createTicketCleaner, type TicketCleaner } from '../../tickets/index.js';
import type { IEventDependents } from '../application/ports/event-dependents.js';

/** Adapter: implements IEventDependents through Registrations' and Tickets' public index.ts. */
export class ModulesEventDependents implements IEventDependents {
  private readonly registrations: EventRegistrationsChecker;
  private readonly tickets: TicketCleaner;

  constructor(db: DbExecutorProvider) {
    this.registrations = createEventRegistrationsChecker(db);
    this.tickets = createTicketCleaner(db);
  }

  hasRegistrations(eventId: string): Promise<boolean> {
    return this.registrations.hasAnyForEvent(eventId);
  }

  removeTicketTypes(eventId: string): Promise<void> {
    return this.tickets.deleteByEvent(eventId);
  }
}
