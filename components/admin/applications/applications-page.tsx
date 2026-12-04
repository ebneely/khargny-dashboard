'use client';

// Applications: the one review desk (b43 W17). One rail holds every queue — monetize requests,
// Travel Managers and Place owners beside the review queues — and the chosen list sits beside it,
// exactly the Inbox's layout. The choice lives in the address (?kind=); J/K/A/R work the open
// list and ?run=1 walks every waiting queue. Hallmark kit only. Every state is designed: first
// load (skeleton), refresh (old rows stay), empty, no match, request failed (retry), busy pill.
import * as React from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/hallmark/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Input } from '@/components/hallmark/fields';
import { PageHeader } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { applicationsApi, type ApplicationKind, type ApplicationRow, type ApplicationState } from '@/lib/api/applications';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { useApplicationCounts } from '@/lib/api/hooks/use-application-counts';
import { dashboardDate } from '@/lib/dashboard-date';
import { queueView, type QueueView } from '@/lib/queue-view';
import { useRouter } from '@/lib/dash-router';
import { accountsApi } from '@/lib/api/accounts';
import { MonetizeRequests } from '../accounts/monetize-requests';
import { QUEUES, useShellInboxCounts } from '../dashboard-shell';
import { useDashboardCopy } from '../dashboard-text';
import { LoadingState, useSubscriberText } from '../subscriber-ui';
import { PendingPhotos } from '../subscriber-photos';
import { PendingVideos } from '../subscriber-videos';
import { CompleteToPublish, MissingCheck } from '../complete-to-publish';
import { HostPapers, TripReports } from '../inbox-marketplace';
import { RenewalsPage } from '../renewals-page';
import { OwnerEvents } from '../inbox-owner-events';
import { ContactMessages } from '../inbox-messages';
import { ScanRequests } from '../inbox-scan-requests';
import { ReviewReports } from '../inbox-review-reports';
import { ApplicationSheet, StateChip } from './application-sheet';
import { Corrections, OwnerRequests, PlacesWithoutHours, Reports, useInboxKeys } from '../review-queues';

type Filter = ApplicationState | 'all';

/** The rail's queue groups under their labels (People is built beside them). */
const PLACE_QUEUES = ['corrections', 'reports', 'owner-requests', 'photos', 'owner-events', 'renewals', 'messages'] as const;
const TRIP_QUEUES = ['lister-documents', 'trip-reports', 'scan-requests', 'review-reports'] as const;
const LATER_QUEUES = ['complete-to-publish', 'missing-price', 'no-hours'] as const;

type RailEntry = { id: string; label: React.ReactNode; count: number | undefined; more?: boolean };

/**
 * The review desk: every list that waits on a person in one rail, the chosen one beside it.
 * No ?kind opens the first entry with something waiting (once the counts land), else monetize;
 * an unknown kind is the same as none. J/K move between items, A applies, R rejects;
 * ?run=1 walks every waiting queue in turn.
 */
export function ApplicationsPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><ApplicationsContent canWrite={canWrite} /></React.Suspense>;
}

function ApplicationsContent({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const { text } = useSubscriberText();
  const params = useSearchParams();
  const router = useRouter();
  const counts = useShellInboxCounts();
  const applications = useApplicationCounts();
  const [pending, setPending] = React.useState(0);
  const loadPending = React.useCallback(() => { accountsApi.monetize('pending').then((r) => setPending(r.pending)).catch(() => undefined); }, []);
  React.useEffect(loadPending, [loadPending]);
  const waiting = QUEUES.filter((entry) => entry.id !== 'no-hours' && (counts?.[entry.count] ?? 0) > 0);
  const asked = params.get('kind');
  const run = params.get('run') === '1';
  const queueItem = (id: string): RailEntry => {
    const entry = QUEUES.find((queue) => queue.id === id)!;
    return { id, label: id === 'photos' ? copy('Photos and videos') : copy(entry.label), count: counts?.[entry.count], more: entry.id === 'owner-events' && !!counts?.owner_events_more };
  };
  const people: RailEntry[] = [
    { id: 'monetize', label: text('Monetize requests', 'طلبات الكسب'), count: pending },
    { id: 'mp', label: text('Travel Managers', 'منظّمو الرحلات'), count: applications.data?.mp },
    { id: 'subs', label: text('Place owners', 'أصحاب الأماكن'), count: applications.data?.subs },
  ];
  const rail: { group: string; items: RailEntry[] }[] = [
    { group: 'People', items: people },
    { group: 'Places', items: PLACE_QUEUES.map(queueItem) },
    { group: 'Trip Managers', items: TRIP_QUEUES.map(queueItem) },
    { group: 'When you have time', items: LATER_QUEUES.map(queueItem) },
  ];
  const entries = rail.flatMap((group) => group.items);
  const kind = asked && entries.some((entry) => entry.id === asked) ? asked : entries.find((entry) => (entry.count ?? 0) > 0)?.id ?? 'monetize';
  const open = (id: string, keepRun = run) => router.replace(`/dashboard/applications?kind=${id}${keepRun ? '&run=1' : ''}`);
  // The queue's view lives in the address beside kind= (none = All); the run walk and the J/K/A/R keys
  // always use the waiting rows, whatever the address says (b43 W21).
  const view = queueView(params, run);
  const setView = (value: QueueView) => router.replace(`/dashboard/applications?kind=${kind}&view=${value}${run ? '&run=1' : ''}`);
  const order = (id: string) => QUEUES.findIndex((entry) => entry.id === id);
  const nextQueue = waiting.find((entry) => order(entry.id) > order(kind)) ?? waiting.find((entry) => entry.id !== kind);
  const openQueue = QUEUES.find((entry) => entry.id === kind);
  const empty = counts !== null && openQueue !== undefined && (counts[openQueue.count] ?? 0) === 0;
  const content = React.useRef<HTMLDivElement>(null);
  useInboxKeys(content);
  const item = (entry: RailEntry) => <button key={entry.id} type="button" data-ro-allow="true" aria-current={entry.id === kind ? 'page' : undefined} onClick={() => open(entry.id)}
    className={`flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-start text-sm lg:w-full ${entry.id === kind ? 'bg-brand-50 font-medium text-primary' : 'text-foreground hover:bg-muted'}`}>
    <span className="min-w-0 flex-1 truncate">{entry.label}</span><span className="tabular-nums text-xs font-semibold">{entry.count || ''}{entry.more ? '+' : ''}</span></button>;
  return <div className="min-w-0 space-y-5">
    <PageHeader title={text('Applications', 'الطلبات')} sub={<>{copy('Everything waiting on a person, oldest first.')} <span className="hidden lg:inline">{copy('Keys: J and K move, A applies, R rejects.')}</span></>} />
    {run && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm" role="status"><span className="font-medium text-primary">{copy('Working through everything that waits, queue by queue.')}</span><span className="flex-1" />{nextQueue && <Button size="sm" variant="soft" className="bg-content" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next queue')}: {copy(nextQueue.label)}</Button>}<Button size="sm" variant="quiet" data-ro-allow="true" onClick={() => open(kind, false)}>{copy('Stop')}</Button></div>}
    <div className="grid gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
      <nav aria-label={copy('Applications lists')} className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:block lg:space-y-0.5 lg:self-start lg:rounded-2xl lg:bg-card lg:p-2 lg:shadow-sm">
        {rail.map((group, index) => <React.Fragment key={group.group}>
          <p className={`hidden px-2.5 ${index === 0 ? 'pt-1' : 'pt-3'} pb-1.5 text-xs text-muted-foreground lg:block`}>{copy(group.group)}</p>
          {group.items.map(item)}
        </React.Fragment>)}
      </nav>
      <div ref={content} className="min-w-0 space-y-4">
        {kind === 'monetize' && <MonetizeRequests canWrite={canWrite} onChanged={loadPending} />}
        {(kind === 'mp' || kind === 'subs') && <ApplicationsList key={kind} kind={kind} canWrite={canWrite} />}
        {kind === 'corrections' && <Corrections canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'reports' && <Reports canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'messages' && <ContactMessages canWrite={canWrite} />}
        {kind === 'renewals' && <RenewalsPage canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'complete-to-publish' && <CompleteToPublish />}
        {kind === 'missing-price' && <MissingCheck check="price" />}
        {kind === 'no-hours' && <PlacesWithoutHours />}
        {kind === 'owner-requests' && <OwnerRequests canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'owner-events' && <OwnerEvents canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'photos' && <><PendingPhotos canWrite={canWrite} view={view} onViewChange={setView} /><PendingVideos canWrite={canWrite} view={view} onViewChange={setView} /></>}
        {kind === 'lister-documents' && <HostPapers view={view} onViewChange={setView} />}
        {kind === 'trip-reports' && <TripReports view={view} onViewChange={setView} />}
        {kind === 'scan-requests' && <ScanRequests canWrite={canWrite} view={view} onViewChange={setView} />}
        {kind === 'review-reports' && <ReviewReports canWrite={canWrite} view={view} onViewChange={setView} />}
        {empty && nextQueue && <Button variant="soft" size="sm" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next')}: {copy(nextQueue.label)} ({counts?.[nextQueue.count]})</Button>}
      </div>
    </div>
  </div>;
}

function ApplicationsList({ kind, canWrite }: { kind: ApplicationKind; canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const [filter, setFilter] = React.useState<Filter>('all');
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);
  const counts = useApplicationCounts();
  React.useEffect(() => { const timer = window.setTimeout(() => setQuery(search), 300); return () => window.clearTimeout(timer); }, [search]);
  const load = React.useCallback(() => applicationsApi.list(kind, filter === 'all' ? undefined : filter, query), [kind, filter, query]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  const filtered = filter !== 'all' || query.trim() !== '';
  const changed = () => { void resource.refetch(); counts.refetch(); };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center gap-3">
      <Segmented<Filter> size="sm" label={text('State', 'الحالة')} value={filter} onChange={setFilter}
        options={[
          { value: 'all', label: text('All', 'الكل') }, { value: 'pending', label: text('Waiting', 'مستني') }, { value: 'approved', label: text('Approved', 'موافق') },
          { value: 'rejected', label: text('Rejected', 'مرفوض') }, { value: 'suspended', label: text('Suspended', 'موقوف') },
        ]} />
      <div className="relative min-w-48 flex-1 sm:max-w-72">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-tertiary" aria-hidden />
        <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text('Name or email', 'الاسم أو الإيميل')} aria-label={text('Search applications', 'دوّر في الطلبات')} className="ps-9" />
      </div>
    </div>

    {resource.error && <ErrorState message={text('Could not load the applications.', 'مقدرناش نحمّل الطلبات.')} retryLabel={text('Try again', 'جرّب تاني')} onRetry={() => { void resource.refetch(); }} />}
    {resource.loading && !resource.data && !resource.error && <Skeleton lines={5} />}
    {resource.data && !resource.error && rows.length === 0 && (filtered
      ? <EmptyState icon={<ClipboardList aria-hidden />} title={text('No application matches.', 'مفيش طلب مطابق.')} body={text('Change the state or the search to see more.', 'غيّر الحالة أو البحث عشان تشوف أكتر.')}
          action={<Button variant="soft" size="sm" onClick={() => { setFilter('pending'); setSearch(''); }}>{text('Show the waiting ones', 'اعرض المستنيين')}</Button>} />
      : <EmptyState icon={<ClipboardList aria-hidden />} title={text('Nothing is waiting.', 'مفيش حاجة مستنية.')} body={text('A new application appears here as soon as someone sends it.', 'أي طلب جديد هيظهر هنا أول ما حد يبعته.')} />)}
    {rows.length > 0 && <ul className="hm-grp" aria-label={text('Applications', 'الطلبات')} aria-busy={resource.loading || undefined}>
      {rows.map((row) => <li key={row.id} className="[&+li]:border-t [&+li]:border-line"><Item row={row} lang={lang} onOpen={() => setOpenId(row.id)} /></li>)}
    </ul>}
    <ApplicationSheet id={openId} kind={kind} canWrite={canWrite} onClose={() => setOpenId(null)} onChanged={changed} />
  </div>;
}

function Item({ row, lang, onOpen }: { row: ApplicationRow; lang: 'en' | 'ar'; onOpen: () => void }) {
  const { text } = useSubscriberText();
  return <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-start transition-colors hover:bg-fill focus-visible:bg-fill">
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold"><bdi>{row.name}</bdi></span>
      <span className="hm-meta block truncate"><span dir="ltr">{row.userEmail ?? '—'}</span>{row.city ? ` · ${row.city}` : ''}<span className="hidden sm:inline">{row.phone ? ' · ' : ''}<span dir="ltr" className="tabular-nums">{row.phone}</span></span></span>
    </span>
    <span className="hm-meta hidden shrink-0 sm:inline">{dashboardDate(row.createdAt, lang)}</span>
    <StateChip state={row.state} />
    <span className="sr-only">{text('Open', 'افتح')}</span>
  </button>;
}
