import { adminApi } from './admin-client';
import { TOURISM_API } from './tourism';

/**
 * W67 row 21: reports on trip reviews (a customer or an organizer flagged a review). Shapes from
 * khargny-backend src/tourism/reviews.service.ts adminReports / setVisibility / closeReport and
 * reviews.api.test.ts. Hiding a review closes its open reports in the same transaction.
 */
export type ReviewReportStatus = 'open' | 'closed';

export interface ReviewReport {
  id: string;
  reason: string;
  status: ReviewReportStatus;
  reporterKind: 'customer' | 'agency';
  createdAt: string;
  closedAt: string | null;
  review: {
    id: string;
    status: 'visible' | 'hidden';
    tripStars: number | null;
    tripText: string | null;
    hostStars: number | null;
    hostTags: string[] | null;
    hostText: string | null;
    replyText: string | null;
    hiddenReason: string | null;
    createdAt: string;
  };
  tripId: string;
  tripTitle: string;
  agencyId: string;
  agencyName: string;
  customerName: string;
}

export const reviewReportsApi = {
  list: (status: ReviewReportStatus) => adminApi.get<ReviewReport[]>(`${TOURISM_API}/reviews/reports`, { status }),
  close: (reportId: string) => adminApi.post<{ id: string; status: 'closed' }>(`${TOURISM_API}/reviews/reports/${reportId}/close`),
  hide: (reviewId: string, reason: string) => adminApi.post<{ id: string; status: 'hidden' }>(`${TOURISM_API}/reviews/${reviewId}/hide`, { reason }),
  restore: (reviewId: string) => adminApi.post<{ id: string; status: 'visible' }>(`${TOURISM_API}/reviews/${reviewId}/restore`),
};

/** All = waiting first (newest first), then closed (newest first). */
export function orderReports(open: ReviewReport[], closed: ReviewReport[]): ReviewReport[] {
  const newest = (a: ReviewReport, b: ReviewReport) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
  return [...open.slice().sort(newest), ...closed.slice().sort(newest)];
}
