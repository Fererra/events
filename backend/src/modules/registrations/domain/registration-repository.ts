import type { Registration, RegistrationStatus } from './registration.js';

/** Persistence port for registrations (implemented in infrastructure). */
export interface IRegistrationRepository {
  findByIdForUpdate(id: string): Promise<Registration | null>;
  listByUser(userId: string): Promise<Registration[]>;
  /** All registrations (admin view), newest first, optionally filtered. */
  listAll(filter?: { eventId?: string; status?: RegistrationStatus }): Promise<Registration[]>;
  countActiveByTicketType(ticketTypeId: string): Promise<number>;
  countActiveByEventGroupedByTicketType(eventId: string): Promise<Map<string, number>>;
  add(registration: Registration): Promise<void>;
  save(registration: Registration): Promise<void>;
}
