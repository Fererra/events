import type { IEventBus } from '../../../../shared/application/event-bus.js';
import type { IUnitOfWork } from '../../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import { EventHasRegistrationsError } from '../../domain/errors.js';
import type { EventDeleted } from '../../domain/event-events.js';
import type { IEventRepository } from '../../domain/event-repository.js';
import type { IClock } from '../ports/clock.js';
import type { IEventDependents } from '../ports/event-dependents.js';

/**
 * Command: deletes a FINISHED or CANCELLED event (LR2 §4.2).
 * - IN_PLANNING / ACTIVE → 409 INVALID_STATUS_TRANSITION;
 * - any registration (active or cancelled) → 409 EVENT_HAS_REGISTRATIONS, so users'
 *   history in /me/registrations is never lost (BUG-06);
 * - otherwise the event and its ticket types are removed atomically, and
 *   `EventDeleted` lets Analytics drop its stats row after COMMIT.
 */
export class DeleteEventUseCase {
  constructor(
    private readonly events: IEventRepository,
    private readonly dependents: IEventDependents,
    private readonly uow: IUnitOfWork,
    private readonly eventBus: IEventBus,
    private readonly clock: IClock,
  ) {}

  async execute(eventId: string): Promise<void> {
    await this.uow.run(async () => {
      const event = await this.events.findByIdForUpdate(eventId);
      if (!event) throw new NotFoundError('Event', eventId);

      event.delete(); // status guard
      if (await this.dependents.hasRegistrations(eventId)) throw new EventHasRegistrationsError();

      await this.dependents.removeTicketTypes(eventId);
      await this.events.delete(eventId);

      const deleted: EventDeleted = {
        type: 'EventDeleted',
        occurredAt: this.clock.now(),
        eventId,
      };
      this.eventBus.publish(deleted);
    });
  }
}
