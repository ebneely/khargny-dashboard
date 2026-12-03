'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Button as KitButton } from '@/components/hallmark/button';
import { useRouter } from '@/lib/dash-router';
import { QUEUES, useShellInboxCounts } from './dashboard-shell';
import { useDashboardCopy } from './dashboard-text';
import { LoadingState } from './subscriber-ui';
import { PendingPhotos } from './subscriber-photos';
import { PendingVideos } from './subscriber-videos';
import { CompleteToPublish, MissingCheck } from './complete-to-publish';
import { HostPapers, TripReports } from './inbox-marketplace';
import { RenewalsPage } from './renewals-page';
import { OwnerEvents } from './inbox-owner-events';
import { ContactMessages } from './inbox-messages';
import { ScanRequests } from './inbox-scan-requests';
import { PageHeader } from '@/components/hallmark/list';
import { Corrections, OwnerRequests, PlacesWithoutHours, Reports, useInboxKeys } from './review-queues';

export function InboxPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><InboxContent canWrite={canWrite} /></React.Suspense>;
}

/**
 * Queues with their counts on the side, the chosen queue beside them (DIRECTION section 1).
 * J/K move between items, A applies or approves, R rejects; ?run=1 walks every queue in turn.
 * The queue code itself lives in review-queues.tsx; the Applications desk opens the same lists.
 */
function InboxContent({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const params = useSearchParams();
  const router = useRouter();
  const counts = useShellInboxCounts();
  const waiting = QUEUES.filter((entry) => entry.id !== 'no-hours' && (counts?.[entry.count] ?? 0) > 0);
  const asked = params.get('queue') ?? params.get('tab');
  const run = params.get('run') === '1';
  const queue = QUEUES.find((entry) => entry.id === asked)?.id ?? waiting[0]?.id ?? 'corrections';
  const open = (id: string, keepRun = run) => router.replace(`/dashboard/inbox?queue=${id}${keepRun ? '&run=1' : ''}`);
  const order = (id: string) => QUEUES.findIndex((entry) => entry.id === id);
  const nextQueue = waiting.find((entry) => order(entry.id) > order(queue)) ?? waiting.find((entry) => entry.id !== queue);
  const content = React.useRef<HTMLDivElement>(null);
  useInboxKeys(content);
  const item = (entry: (typeof QUEUES)[number]) => <button key={entry.id} type="button" data-ro-allow="true" aria-current={entry.id === queue ? 'page' : undefined} onClick={() => open(entry.id)}
    className={`flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-start text-sm lg:w-full ${entry.id === queue ? 'bg-brand-50 font-medium text-primary' : 'text-foreground hover:bg-muted'}`}>
    <span className="min-w-0 flex-1 truncate">{copy(entry.label)}</span><span className="tabular-nums text-xs font-semibold">{counts?.[entry.count] || ''}{entry.id === 'owner-events' && counts?.owner_events_more ? '+' : ''}</span></button>;
  const empty = counts !== null && (counts[QUEUES.find((entry) => entry.id === queue)!.count] ?? 0) === 0;
  return <div className="min-w-0 space-y-5">
    <PageHeader title={copy('Inbox')} sub={<>{copy('Everything waiting on a person, oldest first.')} <span className="hidden lg:inline">{copy('Keys: J and K move, A applies, R rejects.')}</span></>} />
    {run && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm" role="status"><span className="font-medium text-primary">{copy('Working through everything that waits, queue by queue.')}</span><span className="flex-1" />{nextQueue && <KitButton size="sm" variant="soft" className="bg-content" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next queue')}: {copy(nextQueue.label)}</KitButton>}<KitButton size="sm" variant="quiet" data-ro-allow="true" onClick={() => open(queue, false)}>{copy('Stop')}</KitButton></div>}
    <div className="grid gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
      <nav aria-label={copy('Inbox lists')} className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:block lg:space-y-0.5 lg:self-start lg:rounded-2xl lg:bg-card lg:p-2 lg:shadow-sm">
        <p className="hidden px-2.5 pt-1 pb-1.5 text-xs text-muted-foreground lg:block">{copy('Waiting on you')}</p>
        {QUEUES.filter((entry) => entry.id !== 'no-hours').map(item)}
        <p className="hidden px-2.5 pt-3 pb-1.5 text-xs text-muted-foreground lg:block">{copy('When you have time')}</p>
        {QUEUES.filter((entry) => entry.id === 'no-hours').map(item)}
      </nav>
      <div ref={content} className="min-w-0 space-y-4">
        {queue === 'corrections' && <Corrections canWrite={canWrite} />}
        {queue === 'reports' && <Reports canWrite={canWrite} />}
        {queue === 'messages' && <ContactMessages canWrite={canWrite} />}
        {queue === 'renewals' && <RenewalsPage canWrite={canWrite} />}
        {queue === 'complete-to-publish' && <CompleteToPublish />}
        {queue === 'missing-price' && <MissingCheck check="price" />}
        {queue === 'no-hours' && <PlacesWithoutHours />}
        {queue === 'owner-requests' && <OwnerRequests canWrite={canWrite} />}
        {queue === 'owner-events' && <OwnerEvents canWrite={canWrite} />}
        {queue === 'photos' && <><PendingPhotos canWrite={canWrite} /><PendingVideos canWrite={canWrite} /></>}
        {queue === 'lister-documents' && <HostPapers />}
        {queue === 'trip-reports' && <TripReports />}
        {queue === 'scan-requests' && <ScanRequests canWrite={canWrite} />}
        {empty && nextQueue && <KitButton variant="soft" size="sm" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next')}: {copy(nextQueue.label)} ({counts?.[nextQueue.count]})</KitButton>}
      </div>
    </div>
  </div>;
}
