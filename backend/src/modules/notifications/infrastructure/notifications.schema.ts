import { index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { NOTIFICATION_TYPES } from '../domain/notification.js';

export const notificationType = pgEnum('notification_type', NOTIFICATION_TYPES);

/**
 * Owned by Notifications. No FKs to users / events: modules share no tables;
 * the event title is a snapshot so notifications survive event deletion.
 */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    type: notificationType('type').notNull(),
    eventId: uuid('event_id').notNull(),
    eventTitle: text('event_title').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [index('notifications_user_created_idx').on(t.userId, t.createdAt)],
);

export type NotificationRow = typeof notifications.$inferSelect;
