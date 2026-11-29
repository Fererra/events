import type { Venue } from '../venues/types';

export type EventStatus = 'IN_PLANNING' | 'ACTIVE' | 'FINISHED' | 'CANCELLED';
export type EventFilter = 'ALL' | EventStatus;

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  IN_PLANNING: 'In planning',
  ACTIVE: 'Active',
  FINISHED: 'Finished',
  CANCELLED: 'Cancelled',
};

export const EVENT_FILTER_TABS: readonly { key: EventFilter; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'IN_PLANNING', label: 'In planning' },
  { key: 'FINISHED', label: 'Finished' },
  { key: 'CANCELLED', label: 'Cancelled' },
];

export function isEventStatus(value: unknown): value is EventStatus {
  return (
    value === 'IN_PLANNING' ||
    value === 'ACTIVE' ||
    value === 'FINISHED' ||
    value === 'CANCELLED'
  );
}

export function parseEventStatusFilter(raw: string | null): EventFilter {
  return isEventStatus(raw) ? raw : 'ALL';
}

export function isTerminalEventStatus(status: EventStatus): boolean {
  return status === 'FINISHED' || status === 'CANCELLED';
}

/** Event as returned by GET /events and GET /events/:id (ES-19). */
export interface EventItem {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  organizer: string;
  venueId: string;
  status: EventStatus;
  createdAt: string;
}

export interface EventWithVenue extends EventItem {
  venue: Venue | null;
}

/** POST /events body (ES-18). New events always start as IN_PLANNING. */
export interface EventInput {
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  organizer: string;
  venueId: string;
}
