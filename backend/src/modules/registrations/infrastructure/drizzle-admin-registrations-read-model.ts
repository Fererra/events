import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { createUserDirectory, type UserDirectory } from '../../auth/index.js';
import { createEventReader, type EventReader } from '../../events/index.js';
import { createTicketReader, type TicketReader } from '../../tickets/index.js';
import type {
  AdminRegistrationsFilter,
  AdminRegistrationView,
  IAdminRegistrationsReadModel,
} from '../application/ports/admin-registrations-read-model.js';
import type { IRegistrationRepository } from '../domain/registration-repository.js';

/**
 * Admin read model: registrations + batch-loaded event, ticket and user summaries
 * through the providers' public index.ts (one query per module, no N+1).
 */
export class DrizzleAdminRegistrationsReadModel implements IAdminRegistrationsReadModel {
  private readonly events: EventReader;
  private readonly tickets: TicketReader;
  private readonly users: UserDirectory;

  constructor(
    private readonly registrations: IRegistrationRepository,
    db: DbExecutorProvider,
  ) {
    this.events = createEventReader(db);
    this.tickets = createTicketReader(db);
    this.users = createUserDirectory(db);
  }

  async list(filter: AdminRegistrationsFilter): Promise<AdminRegistrationView[]> {
    const list = await this.registrations.listAll(filter);
    if (list.length === 0) return [];

    const unique = (values: string[]) => [...new Set(values)];
    const [eventsById, ticketsById, usersById] = await Promise.all([
      this.events.findSummariesByIds(unique(list.map((r) => r.eventId))),
      this.tickets.findByIds(unique(list.map((r) => r.ticketTypeId))),
      this.users.findByIds(unique(list.map((r) => r.userId))),
    ]);

    const views: AdminRegistrationView[] = [];
    for (const reg of list) {
      const event = eventsById.get(reg.eventId);
      const ticket = ticketsById.get(reg.ticketTypeId);
      const user = usersById.get(reg.userId);
      if (!event || !ticket || !user) continue;
      views.push({
        id: reg.id,
        status: reg.status,
        registeredAt: reg.registeredAt,
        event: {
          id: event.id,
          title: event.title,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          status: event.status,
        },
        ticket: { id: reg.ticketTypeId, type: ticket.type, price: ticket.price },
        user,
      });
    }
    return views;
  }
}
