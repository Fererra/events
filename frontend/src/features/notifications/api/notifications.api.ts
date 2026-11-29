import { api } from '../../../shared/api/client';
import { query } from '../../../shared/api/http';
import type { NotificationsResponse } from '../types';

/** GET /me/notifications — the caller's newest notifications and unread count (ES-45). */
export function fetchNotifications(
  { unreadOnly = false }: { unreadOnly?: boolean } = {},
  signal?: AbortSignal,
): Promise<NotificationsResponse> {
  return api<NotificationsResponse>(
    `/me/notifications${query({ unread: unreadOnly ? 'true' : undefined })}`,
    { signal },
  );
}

/** PATCH /me/notifications/:id/read */
export function markNotificationRead(id: string, signal?: AbortSignal): Promise<void> {
  return api<void>(`/me/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    signal,
  });
}

/** POST /me/notifications/read-all */
export function markAllNotificationsRead(signal?: AbortSignal): Promise<void> {
  return api<void>('/me/notifications/read-all', { method: 'POST', signal });
}
