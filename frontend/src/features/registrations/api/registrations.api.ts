import { api } from '../../../shared/api/client';
import { query } from '../../../shared/api/http';
import type {
  AdminRegistration,
  CreateTicketTypeInput,
  EventRegistration,
  EventTicketSummary,
  MyRegistration,
  RegistrationStatus,
  TicketType,
} from '../types';

const enc = encodeURIComponent;

/** GET /events/:id/tickets — public: types with price, limit and remaining seats (ES-22). */
export function fetchEventTickets(eventId: string, signal?: AbortSignal): Promise<TicketType[]> {
  return api<TicketType[]>(`/events/${enc(eventId)}/tickets`, { auth: false, signal });
}

/** POST /events/:id/tickets — admin (ES-21). */
export function createEventTicket(
  eventId: string,
  input: CreateTicketTypeInput,
  signal?: AbortSignal,
): Promise<TicketType> {
  return api<TicketType>(`/events/${enc(eventId)}/tickets`, {
    method: 'POST',
    body: { type: input.type.trim(), limit: input.limit, price: input.price },
    signal,
  });
}

/** POST /events/:eventId/registrations — atomic limit check, 409 TICKETS_SOLD_OUT (ES-23). */
export function registerForEvent(
  eventId: string,
  ticketTypeId: string,
  signal?: AbortSignal,
): Promise<EventRegistration> {
  return api<EventRegistration>(`/events/${enc(eventId)}/registrations`, {
    method: 'POST',
    body: { ticketTypeId },
    signal,
  });
}

/** GET /me/registrations — the caller's own registrations (ES-26). */
export function fetchMyRegistrations(signal?: AbortSignal): Promise<MyRegistration[]> {
  return api<MyRegistration[]>('/me/registrations', { signal });
}

/** DELETE /registrations/:id — owner or admin (ES-24 / ES-25). */
export function cancelRegistration(registrationId: string, signal?: AbortSignal): Promise<void> {
  return api<void>(`/registrations/${enc(registrationId)}`, { method: 'DELETE', signal });
}

/** GET /admin/registrations — all users' registrations, admin only (ES-25 / BUG-04). */
export function fetchAllRegistrations(
  filter: { eventId?: string; status?: RegistrationStatus } = {},
  signal?: AbortSignal,
): Promise<AdminRegistration[]> {
  return api<AdminRegistration[]>(`/admin/registrations${query(filter)}`, { signal });
}

/** Ticket totals per event for admin tables (one GET /events/:id/tickets per event). */
export async function fetchTicketSummariesByEvent(
  eventIds: readonly string[],
  signal?: AbortSignal,
): Promise<Record<string, EventTicketSummary>> {
  const entries = await Promise.all(
    eventIds.map(async (id) => {
      const tickets = await fetchEventTickets(id, signal);
      const summary: EventTicketSummary = {
        typesCount: tickets.length,
        totalLimit: tickets.reduce((sum, t) => sum + t.limit, 0),
        totalRemaining: tickets.reduce((sum, t) => sum + t.remaining, 0),
      };
      return [id, summary] as const;
    }),
  );
  return Object.fromEntries(entries);
}
