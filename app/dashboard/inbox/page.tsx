import { dashRedirect } from '@/lib/dash-lang-server';

/**
 * The review queues moved to Applications (b43 W17); the Inbox becomes notifications only in a
 * later job. Until that feed ships, every old Inbox address forwards there, staying in the
 * request's language: ?queue= (or ?tab=) becomes ?kind=, ?run=1 keeps walking, the rest goes bare.
 */
export default async function InboxRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const asked = typeof params.queue === 'string' ? params.queue : typeof params.tab === 'string' ? params.tab : undefined;
  // A renewals deep link carries its request along; the Renewals list opens it there.
  const request = typeof params['renewals-request'] === 'string' ? params['renewals-request'] : undefined;
  const query = new URLSearchParams();
  if (asked) query.set('kind', asked);
  if (params.run === '1') query.set('run', '1');
  if (request) query.set('renewals-request', request);
  await dashRedirect(`/dashboard/applications${query.size ? '?' + query : ''}`);
}
