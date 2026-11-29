import type { Notification } from './notification.js';

/** Persistence port for notifications. */
export interface INotificationRepository {
  addMany(notifications: readonly Notification[]): Promise<void>;
  findById(id: string): Promise<Notification | null>;
  /** Newest first; at most `limit` items. */
  listByUser(
    userId: string,
    options: { unreadOnly: boolean; limit: number },
  ): Promise<Notification[]>;
  countUnread(userId: string): Promise<number>;
  save(notification: Notification): Promise<void>;
  markAllRead(userId: string, at: Date): Promise<void>;
}
