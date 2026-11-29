import { api } from '../../../shared/api/client';
import { fetchAllPages, query } from '../../../shared/api/http';
import type { PaginatedResponse } from '../../../shared/api/types';
import { fetchAllVenues, fetchVenueById } from '../../venues/api/venues.api';
import type { Venue } from '../../venues/types';
import type { EventInput, EventItem, EventStatus, EventWithVenue } from '../types';

const enc = encodeURIComponent;

export interface FetchEventsParams {
  page?: number;
  limit?: number;
  status?: EventStatus;
  venueId?: string;
}

/** Transitions allowed by the backend state machine (LR2 §4.2, ES-20). */
export const ALLOWED_STATUS_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
  IN_PLANNING: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['FINISHED', 'CANCELLED'],
  FINISHED: [],
  CANCELLED: [],
};

function listEvents(
  params: FetchEventsParams,
  signal?: AbortSignal,
): Promise<PaginatedResponse<EventItem>> {
  return api<PaginatedResponse<EventItem>>(`/events${query({ ...params })}`, {
    auth: false,
    signal,
  });
}

async function attachVenues(events: EventItem[], signal?: AbortSignal): Promise<EventWithVenue[]> {
  const ids = [...new Set(events.map((e) => e.venueId))];
  const venues = await Promise.all(
    ids.map((id) => fetchVenueById(id, signal).catch((): Venue | null => null)),
  );
  const byId = new Map(ids.map((id, i) => [id, venues[i] ?? null]));
  return events.map((e) => ({ ...e, venue: byId.get(e.venueId) ?? null }));
}

/** GET /events?page&limit&status&venueId — public (ES-19), with venue details attached. */
export async function fetchEvents(
  { page = 1, limit = 6, status, venueId }: FetchEventsParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<EventWithVenue>> {
  const res = await listEvents({ page, limit, status, venueId }, signal);
  return { ...res, items: await attachVenues(res.items, signal) };
}

/** Number of events per status tab (uses `total` of a 1-item page per status). */
export async function fetchEventCountsByStatus(
  signal?: AbortSignal,
): Promise<Record<'ALL' | EventStatus, number>> {
  const statuses: EventStatus[] = ['ACTIVE', 'IN_PLANNING', 'FINISHED', 'CANCELLED'];
  const [all, ...perStatus] = await Promise.all([
    listEvents({ page: 1, limit: 1 }, signal),
    ...statuses.map((status) => listEvents({ page: 1, limit: 1, status }, signal)),
  ]);
  const counts = { ALL: all?.total ?? 0 } as Record<'ALL' | EventStatus, number>;
  statuses.forEach((s, i) => (counts[s] = perStatus[i]?.total ?? 0));
  return counts;
}

/** Every event with its venue (admin panel). Venues are loaded once. */
export async function fetchAllEvents(signal?: AbortSignal): Promise<EventWithVenue[]> {
  const [events, venues] = await Promise.all([
    fetchAllPages((page, limit) => listEvents({ page, limit }, signal)),
    fetchAllVenues(signal),
  ]);
  const byId = new Map(venues.map((v) => [v.id, v]));
  return events.map((e) => ({ ...e, venue: byId.get(e.venueId) ?? null }));
}

/** GET /events/:id — public (ES-19). */
export async function fetchEventById(id: string, signal?: AbortSignal): Promise<EventWithVenue> {
  const event = await api<EventItem>(`/events/${enc(id)}`, { auth: false, signal });
  return (await attachVenues([event], signal))[0] as EventWithVenue;
}

/** Events held at a venue, soonest first (venue details page). */
export async function fetchEventsByVenue(
  venueId: string,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  const events = await fetchAllPages((page, limit) => listEvents({ page, limit, venueId }, signal));
  return events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Events per venue, total and scheduled (IN_PLANNING / ACTIVE) — admin venues tab. */
export function countEventsByVenue(events: readonly EventItem[]): {
  total: Record<string, number>;
  scheduled: Record<string, number>;
} {
  const total: Record<string, number> = {};
  const scheduled: Record<string, number> = {};
  for (const e of events) {
    total[e.venueId] = (total[e.venueId] ?? 0) + 1;
    if (e.status === 'IN_PLANNING' || e.status === 'ACTIVE') {
      scheduled[e.venueId] = (scheduled[e.venueId] ?? 0) + 1;
    }
  }
  return { total, scheduled };
}

/** POST /events — admin; created as IN_PLANNING (ES-18). */
export async function createEvent(input: EventInput, signal?: AbortSignal): Promise<EventWithVenue> {
  const created = await api<EventItem>('/events', {
    method: 'POST',
    body: {
      title: input.title.trim(),
      description: input.description.trim(),
      startsAt: new Date(input.startsAt).toISOString(),
      endsAt: new Date(input.endsAt).toISOString(),
      organizer: input.organizer.trim(),
      venueId: input.venueId,
    },
    signal,
  });
  return (await attachVenues([created], signal))[0] as EventWithVenue;
}

/** PATCH /events/:id/status — admin; publish requires ≥ 1 ticket type (ES-20). */
export async function updateEventStatus(
  id: string,
  status: EventStatus,
  signal?: AbortSignal,
): Promise<EventWithVenue> {
  const updated = await api<EventItem>(`/events/${enc(id)}/status`, {
    method: 'PATCH',
    body: { status },
    signal,
  });
  return (await attachVenues([updated], signal))[0] as EventWithVenue;
}

/** DELETE /events/:id — admin; only FINISHED / CANCELLED events without registrations (ES-20). */
export function deleteEvent(id: string, signal?: AbortSignal): Promise<void> {
  return api<void>(`/events/${enc(id)}`, { method: 'DELETE', signal });
}
