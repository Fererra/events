import { api } from '../../../shared/api/client';
import { fetchAllPages, query } from '../../../shared/api/http';
import type { PaginatedResponse } from '../../../shared/api/types';
import type { Venue, VenueInput } from '../types';

/** GET /venues?page&limit — public (ES-14). */
export function fetchVenues(
  { page = 1, limit = 6 }: { page?: number; limit?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Venue>> {
  return api<PaginatedResponse<Venue>>(`/venues${query({ page, limit })}`, {
    auth: false,
    signal,
  });
}

/** All venues (admin forms, selects) — walks every page of GET /venues. */
export function fetchAllVenues(signal?: AbortSignal): Promise<Venue[]> {
  return fetchAllPages((page, limit) => fetchVenues({ page, limit }, signal));
}

/** GET /venues/:id — public (ES-14). */
export function fetchVenueById(id: string, signal?: AbortSignal): Promise<Venue> {
  return api<Venue>(`/venues/${encodeURIComponent(id)}`, { auth: false, signal });
}

function toBody(input: Partial<VenueInput>) {
  return {
    ...(input.name !== undefined && { name: input.name.trim() }),
    ...(input.address !== undefined && { address: input.address.trim() }),
    ...(input.capacity !== undefined && input.capacity !== null && { capacity: input.capacity }),
  };
}

/** POST /venues — admin (ES-13). */
export function createVenue(input: VenueInput, signal?: AbortSignal): Promise<Venue> {
  return api<Venue>('/venues', { method: 'POST', body: toBody(input), signal });
}

/** PATCH /venues/:id — admin (ES-15). */
export function updateVenue(
  id: string,
  input: Partial<VenueInput>,
  signal?: AbortSignal,
): Promise<Venue> {
  return api<Venue>(`/venues/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: toBody(input),
    signal,
  });
}

/** DELETE /venues/:id — admin; 409 VENUE_HAS_EVENTS while events are scheduled (ES-16). */
export function deleteVenue(id: string, signal?: AbortSignal): Promise<void> {
  return api<void>(`/venues/${encodeURIComponent(id)}`, { method: 'DELETE', signal });
}
