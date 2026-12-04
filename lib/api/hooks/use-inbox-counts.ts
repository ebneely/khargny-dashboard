'use client';

import * as React from 'react';
import { adminApi } from '@/lib/api/admin-client';
import type { InboxCounts } from '@/lib/api/inbox';

/** Every Inbox queue's waiting count (GET /v1/admin/inbox), refreshed when `key` changes (the page). */
export function useInboxCounts(key?: string) {
  const [counts, setCounts] = React.useState<InboxCounts | null>(null);
  React.useEffect(() => {
    let live = true;
    // §13: the two publish queues live on the places endpoints, not the inbox counts,
    // so their badges are read beside them (limit 1: only meta.total is wanted).
    Promise.all([
      adminApi.get<{ counts?: InboxCounts }>('/v1/admin/inbox', { type: 'corrections', limit: 1 }),
      adminApi.get<{ meta?: { total?: number } }>('/v1/admin/places/complete-to-publish', { limit: 1 }).catch(() => null),
      adminApi.get<{ meta?: { total?: number } }>('/v1/admin/places/missing-check', { check: 'price', limit: 1 }).catch(() => null),
      adminApi.get<{ items?: unknown[]; nextCursor?: string | null }>('/v1/admin/events', { status: 'pending' }).catch(() => null),
      adminApi.get<{ counts?: { new?: number } }>('/v1/admin/contact-messages', { status: 'new', limit: 1 }).catch(() => null),
      // Row 21: only the waiting review reports count (the backend sends at most 300).
      adminApi.get<unknown[]>('/v1/admin/tourism/reviews/reports', { status: 'open' }).catch(() => null),
    ]).then(([res, queue, missingPrice, events, messages, reviewReports]) => {
      if (!live) return;
      // Row 15: places asking for scan access share the Scan requests channel with the Trip Managers,
      // so the channel (and the shell badge) count both; the separate key is folded in, never added twice.
      const { place_scan_requests: placeScan, ...inbox } = res.counts ?? {};
      setCounts({
        ...inbox,
        scan_requests: (inbox.scan_requests ?? 0) + (placeScan ?? 0),
        complete_to_publish: queue?.meta?.total ?? 0,
        missing_price: missingPrice?.meta?.total ?? 0,
        // The queue pages by 50: a next cursor means more than the count shows (the rail adds a +).
        owner_events: events?.items?.length ?? 0,
        owner_events_more: events?.nextCursor ? 1 : 0,
        messages: messages?.counts?.new ?? 0,
        review_reports: Array.isArray(reviewReports) ? reviewReports.length : 0,
      });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [key]);
  return counts;
}

/**
 * People waiting: every queue except the backlogs that are not people — places without
 * hours, and the two publish queues (297 + 115 places would drown the Inbox badge).
 */
const BACKLOG_QUEUES = new Set(['no_hours', 'complete_to_publish', 'missing_price', 'owner_events_more']);
export const waitingTotal = (counts: InboxCounts | null) =>
  Object.entries(counts ?? {}).reduce((sum, [queue, count]) => (BACKLOG_QUEUES.has(queue) ? sum : sum + (Number(count) || 0)), 0);
