import { describe, expect, it, vi } from 'vitest';

vi.mock('./admin-client', () => ({ adminApi: {} }));
vi.mock('./tourism', () => ({ TOURISM_API: '/v1/admin/tourism' }));
import { orderReports, type ReviewReport } from './review-reports';

const report = (id: string, status: 'open' | 'closed', createdAt: string) => ({ id, status, createdAt }) as ReviewReport;

describe('orderReports', () => {
  it('should list the waiting reports first, each group newest first', () => {
    const open = [report('o1', 'open', '2026-12-01T10:00:00Z'), report('o2', 'open', '2026-12-03T10:00:00Z')];
    const closed = [report('c1', 'closed', '2026-12-04T10:00:00Z'), report('c2', 'closed', '2026-11-30T10:00:00Z')];
    expect(orderReports(open, closed).map((row) => row.id)).toEqual(['o2', 'o1', 'c1', 'c2']);
  });
});
