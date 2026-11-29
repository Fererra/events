import { api } from '../../../shared/api/client';
import { query } from '../../../shared/api/http';
import type { EventAnalyticsItem, FetchEventAnalyticsParams } from '../types';

/**
 * GET /admin/attendance?from&to&status — admin only (ES-28).
 * Not `/analytics/events`: ad blockers drop requests whose URL contains `/analytics/`.
 */
export function fetchEventAnalytics(
  params: FetchEventAnalyticsParams = {},
  signal?: AbortSignal,
): Promise<EventAnalyticsItem[]> {
  return api<EventAnalyticsItem[]>(
    `/admin/attendance${query({ from: params.from, to: params.to, status: params.status })}`,
    { signal },
  );
}
