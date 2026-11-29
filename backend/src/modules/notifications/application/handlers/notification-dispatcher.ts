import type { IEventBus } from '../../../../shared/application/event-bus.js';
import type { IUnitOfWork } from '../../../../shared/application/unit-of-work.js';
import type { EventCancelled } from '../../../events/index.js';
import type { RegistrationCancelled, RegistrationCreated } from '../../../registrations/index.js';
import { Notification, type NotificationType } from '../../domain/notification.js';
import type { INotificationRepository } from '../../domain/notification-repository.js';
import type { IClock, IEventAttendees, IEventTitles, IIdGenerator } from '../ports/recipients.js';

/**
 * Subscriber: turns domain events into in-app notifications (ES-45).
 * Runs asynchronously after the publisher's COMMIT in its own transaction,
 * so a failure here never affects registrations or event management.
 */
export class NotificationDispatcher {
  constructor(
    private readonly notifications: INotificationRepository,
    private readonly titles: IEventTitles,
    private readonly attendees: IEventAttendees,
    private readonly uow: IUnitOfWork,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  subscribe(bus: IEventBus): void {
    bus.subscribe<RegistrationCreated>('RegistrationCreated', (e) => this.onRegistrationCreated(e));
    bus.subscribe<RegistrationCancelled>('RegistrationCancelled', (e) =>
      this.onRegistrationCancelled(e),
    );
    bus.subscribe<EventCancelled>('EventCancelled', (e) => this.onEventCancelled(e));
  }

  onRegistrationCreated(e: RegistrationCreated): Promise<void> {
    return this.notify([e.userId], 'REGISTRATION_CONFIRMED', e.eventId);
  }

  onRegistrationCancelled(e: RegistrationCancelled): Promise<void> {
    const type: NotificationType =
      e.cancelledBy === 'admin'
        ? 'REGISTRATION_CANCELLED_BY_ADMIN'
        : 'REGISTRATION_CANCELLED_BY_USER';
    return this.notify([e.userId], type, e.eventId);
  }

  /** Every user with an active registration learns that the event will not take place. */
  async onEventCancelled(e: EventCancelled): Promise<void> {
    const userIds = await this.attendees.activeUserIds(e.eventId);
    await this.notify(userIds, 'EVENT_CANCELLED', e.eventId);
  }

  private async notify(userIds: string[], type: NotificationType, eventId: string): Promise<void> {
    if (userIds.length === 0) return;
    const title = (await this.titles.titlesByIds([eventId])).get(eventId) ?? 'Event';
    const now = this.clock.now();
    const batch = userIds.map((userId) =>
      Notification.create({
        id: this.ids.next(),
        userId,
        type,
        eventId,
        eventTitle: title,
        createdAt: now,
      }),
    );
    await this.uow.run(() => this.notifications.addMany(batch));
  }
}
