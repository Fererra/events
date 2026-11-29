import type { Notification, NotificationType } from '../../domain/notification.js';
import type { INotificationRepository } from '../../domain/notification-repository.js';

export interface NotificationDto {
  id: string;
  type: NotificationType;
  event: { id: string; title: string };
  createdAt: string;
  readAt: string | null;
}

export interface MyNotificationsDto {
  items: NotificationDto[];
  unreadCount: number;
}

export const MAX_NOTIFICATIONS = 50;

export function toNotificationDto(n: Notification): NotificationDto {
  return {
    id: n.id,
    type: n.type,
    event: { id: n.eventId, title: n.eventTitle },
    createdAt: n.createdAt.toISOString(),
    readAt: n.readAt?.toISOString() ?? null,
  };
}

/** Query (CQS): the caller's own notifications (newest 50) and the unread count. */
export class ListMyNotificationsQuery {
  constructor(private readonly notifications: INotificationRepository) {}

  async execute(userId: string, unreadOnly = false): Promise<MyNotificationsDto> {
    const [items, unreadCount] = await Promise.all([
      this.notifications.listByUser(userId, { unreadOnly, limit: MAX_NOTIFICATIONS }),
      this.notifications.countUnread(userId),
    ]);
    return { items: items.map(toNotificationDto), unreadCount };
  }
}
