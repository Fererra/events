import { and, count, desc, eq, isNull } from 'drizzle-orm';
import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { Notification } from '../domain/notification.js';
import type { INotificationRepository } from '../domain/notification-repository.js';
import { notifications, type NotificationRow } from './notifications.schema.js';

const toDomain = (row: NotificationRow) => Notification.restore({ ...row });

export class DrizzleNotificationRepository implements INotificationRepository {
  constructor(private readonly db: DbExecutorProvider) {}

  async addMany(batch: readonly Notification[]): Promise<void> {
    if (batch.length === 0) return;
    await this.db
      .executor()
      .insert(notifications)
      .values(
        batch.map((n) => ({
          id: n.id,
          userId: n.userId,
          type: n.type,
          eventId: n.eventId,
          eventTitle: n.eventTitle,
          createdAt: n.createdAt,
          readAt: n.readAt,
        })),
      );
  }

  async findById(id: string): Promise<Notification | null> {
    const [row] = await this.db
      .executor()
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string, { unreadOnly, limit }: { unreadOnly: boolean; limit: number }) {
    const rows = await this.db
      .executor()
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          unreadOnly ? isNull(notifications.readAt) : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit);
    return rows.map(toDomain);
  }

  async countUnread(userId: string): Promise<number> {
    const [row] = await this.db
      .executor()
      .select({ n: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return Number(row?.n ?? 0);
  }

  async save(n: Notification): Promise<void> {
    await this.db
      .executor()
      .update(notifications)
      .set({ readAt: n.readAt })
      .where(eq(notifications.id, n.id));
  }

  async markAllRead(userId: string, at: Date): Promise<void> {
    await this.db
      .executor()
      .update(notifications)
      .set({ readAt: at })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  }
}
