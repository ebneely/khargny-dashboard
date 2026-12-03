import { NotificationsPage } from '@/components/admin/notifications-page';
import { dashRedirect } from '@/lib/dash-lang-server';

/**
 * The Inbox is now the notifications feed (b43 W18); the review queues live in Applications
 * (W17). Old queue links keep going there, staying in the request's language: ?queue= (or
 * ?tab=) becomes ?kind=, ?run=1 keeps walking, and a renewals deep link carries its request
 * along. Everything else opens the feed.
 */
export default async function InboxRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  if (typeof params.queue === 'string' || typeof params.tab === 'string' || params.run === '1' || typeof params['renewals-request'] === 'string') {
    const asked = typeof params.queue === 'string' ? params.queue : typeof params.tab === 'string' ? params.tab : undefined;
    const request = typeof params['renewals-request'] === 'string' ? params['renewals-request'] : undefined;
    const query = new URLSearchParams();
    if (asked) query.set('kind', asked);
    if (params.run === '1') query.set('run', '1');
    if (request) query.set('renewals-request', request);
    await dashRedirect(`/dashboard/applications${query.size ? '?' + query : ''}`);
  }
  return <NotificationsPage />;
}
