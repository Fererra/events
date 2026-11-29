import { api } from '../../../shared/api/client';
import { query } from '../../../shared/api/http';
import type { EventAnalyticsItem, FetchEventAnalyticsParams } from '../types';

/** GET /analytics/events?from&to&status — admin only (ES-28). */
export function fetchEventAnalytics(
  params: FetchEventAnalyticsParams = {},
  signal?: AbortSignal,
): Promise<EventAnalyticsItem[]> {
  return api<EventAnalyticsItem[]>(
    `/analytics/events${query({ from: params.from, to: params.to, status: params.status })}`,
    { signal },
  );
}
