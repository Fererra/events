import { inArray } from 'drizzle-orm';
import type { DbExecutorProvider } from '../../../shared/infrastructure/db/database.js';
import { users } from './auth.schema.js';

/** Public projection of an account for other modules (never the password hash). */
export interface UserSummary {
  id: string;
  email: string;
  fullName: string;
}

/** "Surname Name", falling back to the e-mail for accounts without a name (e.g. bootstrap admin). */
export function fullNameOf(row: { email: string; surname: string | null; name: string | null }) {
  const full = [row.surname, row.name].filter(Boolean).join(' ').trim();
  return full || row.email;
}

/** Batch lookup of users by id (one query, no N+1). */
export class DrizzleUserDirectory {
  constructor(private readonly db: DbExecutorProvider) {}

  async findByIds(ids: readonly string[]): Promise<Map<string, UserSummary>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .executor()
      .select({ id: users.id, email: users.email, surname: users.surname, name: users.name })
      .from(users)
      .where(inArray(users.id, [...ids]));
    return new Map(rows.map((r) => [r.id, { id: r.id, email: r.email, fullName: fullNameOf(r) }]));
  }
}
