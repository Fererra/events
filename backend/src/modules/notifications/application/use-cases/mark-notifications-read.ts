import type { IUnitOfWork } from '../../../../shared/application/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { INotificationRepository } from '../../domain/notification-repository.js';
import type { IClock } from '../ports/recipients.js';

/** Command: marks one of the caller's notifications as read. Foreign ids look like 404. */
export class MarkNotificationReadUseCase {
  constructor(
    private readonly notifications: INotificationRepository,
    private readonly uow: IUnitOfWork,
    private readonly clock: IClock,
  ) {}

  async execute(input: { notificationId: string; userId: string }): Promise<void> {
    await this.uow.run(async () => {
      const n = await this.notifications.findById(input.notificationId);
      // Do not reveal that someone else's notification exists.
      if (!n || n.userId !== input.userId) throw new NotFoundError('Notification');
      n.markRead(this.clock.now());
      await this.notifications.save(n);
    });
  }
}

/** Command: marks all of the caller's notifications as read. */
export class MarkAllNotificationsReadUseCase {
  constructor(
    private readonly notifications: INotificationRepository,
    private readonly uow: IUnitOfWork,
    private readonly clock: IClock,
  ) {}

  async execute(userId: string): Promise<void> {
    await this.uow.run(() => this.notifications.markAllRead(userId, this.clock.now()));
  }
}
