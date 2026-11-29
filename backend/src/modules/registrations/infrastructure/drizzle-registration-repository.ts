import { and, desc, eq, sql } from 'drizzle-orm';
import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { Registration, type RegistrationStatus } from '../domain/registration.js';
import type { IRegistrationRepository } from '../domain/registration-repository.js';
import { registrations, type RegistrationRow } from './registrations.schema.js';

function toDomain(row: RegistrationRow): Registration {
  return Registration.restore({
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    ticketTypeId: row.ticketTypeId,
    status: row.status,
    registeredAt: row.registeredAt,
  });
}

export class DrizzleRegistrationRepository implements IRegistrationRepository {
  constructor(private readonly db: DbExecutorProvider) {}

  async findByIdForUpdate(id: string): Promise<Registration | null> {
    const [row] = await this.db
      .executor()
      .select()
      .from(registrations)
      .where(eq(registrations.id, id))
      .for('update');
    return row ? toDomain(row) : null;
  }

  async listByUser(userId: string): Promise<Registration[]> {
    const rows = await this.db
      .executor()
      .select()
      .from(registrations)
      .where(eq(registrations.userId, userId))
      .orderBy(desc(registrations.registeredAt));
    return rows.map(toDomain);
  }

  async listAll(filter: { eventId?: string; status?: RegistrationStatus } = {}) {
    const conditions = [
      filter.eventId ? eq(registrations.eventId, filter.eventId) : undefined,
      filter.status ? eq(registrations.status, filter.status) : undefined,
    ].filter((c) => c !== undefined);
    const rows = await this.db
      .executor()
      .select()
      .from(registrations)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(registrations.registeredAt));
    return rows.map(toDomain);
  }

  async countActiveByTicketType(ticketTypeId: string): Promise<number> {
    const [row] = await this.db
      .executor()
      .select({ total: sql<number>`count(*)::int` })
      .from(registrations)
      .where(and(eq(registrations.ticketTypeId, ticketTypeId), eq(registrations.status, 'ACTIVE')));
    return Number(row?.total ?? 0);
  }

  async countActiveByEventGroupedByTicketType(eventId: string): Promise<Map<string, number>> {
    const rows = await this.db
      .executor()
      .select({
        ticketTypeId: registrations.ticketTypeId,
        sold: sql<number>`count(*)::int`,
      })
      .from(registrations)
      .where(and(eq(registrations.eventId, eventId), eq(registrations.status, 'ACTIVE')))
      .groupBy(registrations.ticketTypeId);

    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.ticketTypeId, Number(row.sold));
    }
    return counts;
  }

  async listActiveUserIdsByEvent(eventId: string): Promise<string[]> {
    const rows = await this.db
      .executor()
      .selectDistinct({ userId: registrations.userId })
      .from(registrations)
      .where(and(eq(registrations.eventId, eventId), eq(registrations.status, 'ACTIVE')));
    return rows.map((r) => r.userId);
  }

  async hasAnyForEvent(eventId: string): Promise<boolean> {
    const [row] = await this.db
      .executor()
      .select({ id: registrations.id })
      .from(registrations)
      .where(eq(registrations.eventId, eventId))
      .limit(1);
    return row !== undefined;
  }

  async add(registration: Registration): Promise<void> {
    await this.db.executor().insert(registrations).values({
      id: registration.id,
      userId: registration.userId,
      eventId: registration.eventId,
      ticketTypeId: registration.ticketTypeId,
      status: registration.status,
      registeredAt: registration.registeredAt,
    });
  }

  async save(registration: Registration): Promise<void> {
    await this.db
      .executor()
      .update(registrations)
      .set({ status: registration.status })
      .where(eq(registrations.id, registration.id));
  }
}
