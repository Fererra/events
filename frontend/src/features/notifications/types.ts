export type NotificationType =
  | 'REGISTRATION_CONFIRMED'
  | 'REGISTRATION_CANCELLED_BY_USER'
  | 'REGISTRATION_CANCELLED_BY_ADMIN'
  | 'EVENT_CANCELLED';

/** GET /me/notifications item (ES-45). */
export interface NotificationItem {
  id: string;
  type: NotificationType;
  event: { id: string; title: string };
  createdAt: string;
  readAt: string | null;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
}

/** Human-readable text for each notification type. */
export function notificationText(n: NotificationItem): string {
  switch (n.type) {
    case 'REGISTRATION_CONFIRMED':
      return `Your registration for "${n.event.title}" is confirmed.`;
    case 'REGISTRATION_CANCELLED_BY_USER':
      return `You cancelled your registration for "${n.event.title}".`;
    case 'REGISTRATION_CANCELLED_BY_ADMIN':
      return `An administrator cancelled your registration for "${n.event.title}".`;
    case 'EVENT_CANCELLED':
      return `"${n.event.title}" has been cancelled by the organizer.`;
  }
}
