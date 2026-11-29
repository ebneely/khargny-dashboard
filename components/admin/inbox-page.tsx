'use client';

import * as React from 'react';
import Link from '@/components/lang-link';
import { Check, Clock, Inbox, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button as KitButton, buttonClass } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { EmptyState, ErrorState } from '@/components/hallmark/feedback';
import { Field, Input } from '@/components/hallmark/fields';
import { Sheet } from '@/components/hallmark/sheet';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/lib/dash-router';
import { QUEUES, useShellInboxCounts } from './dashboard-shell';
import { useDashboardCopy } from './dashboard-text';
import { LoadingState, RequestError, useSubscriberText, type ActionField, type ActionSpec } from './subscriber-ui';
import { AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { applyCorrection, closeReport, loadInbox, rejectCorrection, replyOwnerRequest, type AppReportRow, type CorrectionRow, type InboxPage, type NoHoursRow } from '@/lib/api/inbox';
import { loadSubmissions, type SubmissionRow } from '@/lib/api/submissions';
import { SubmissionValue } from './submission-value';
import { SubmissionMedia } from './submission-media';
import { deviceText } from './submissions-page';
import { PendingPhotos } from './subscriber-photos';
import { CompleteToPublish, MissingCheck } from './complete-to-publish';
import { RenewalsPage } from './renewals-page';
import { AR_LOCALE } from '@/lib/locale';

const PROMISE_HOURS = 48;

/** One queue card on the page background: rounded, hairline edge, selection ring for J/K. */
function QueueCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div data-inbox-row className={`rounded-2xl bg-content p-4 shadow-[0_0_0_1px_var(--line)] transition-shadow data-[selected=true]:shadow-[0_0_0_2px_var(--tint),0_0_0_1px_var(--line)] ${className ?? ''}`}>{children}</div>;
}

/** The card row that names the thing and carries its actions: bold name, chips, pills at the end. */
function CardHead({ name, chips, actions }: { name: React.ReactNode; chips?: React.ReactNode; actions?: React.ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="min-w-0 truncate text-body font-bold text-label">{name}</span>
      {chips}
    </div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
  </div>;
}

/** The small chips under a card's facts: source, history, age, promise. */
function CardMeta({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5">{children}</div>;
}

export function InboxPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><InboxContent canWrite={canWrite} /></React.Suspense>;
}

/**
 * Queues with their counts on the side, the chosen queue beside them (DIRECTION section 1).
 * J/K move between items, A applies or approves, R rejects; ?run=1 walks every queue in turn.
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
    <span className="min-w-0 flex-1 truncate">{copy(entry.label)}</span><span className="tabular-nums text-xs font-semibold">{counts?.[entry.count] || ''}</span></button>;
  const empty = counts !== null && (counts[QUEUES.find((entry) => entry.id === queue)!.count] ?? 0) === 0;
  return <div className="min-w-0 space-y-5">
    <header><h1 className="flex items-center gap-2 font-display text-2xl font-semibold"><Inbox className="size-5 text-primary" aria-hidden="true" />{copy('Inbox')}</h1><p className="mt-1 max-w-[72ch] text-sm text-muted-foreground">{copy('Everything waiting on a person, oldest first. We answer within 48 hours.')} <span className="hidden lg:inline">{copy('Keys: J and K move, A applies, R rejects.')}</span></p></header>
    {run && <div className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-50 px-4 py-2.5 text-sm" role="status"><span className="font-medium text-primary">{copy('Working through everything that waits, queue by queue.')}</span><span className="flex-1" />{nextQueue && <KitButton size="sm" variant="soft" className="bg-content" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next queue')}: {copy(nextQueue.label)}</KitButton>}<KitButton size="sm" variant="quiet" data-ro-allow="true" onClick={() => open(queue, false)}>{copy('Stop')}</KitButton></div>}
    <div className="grid gap-5 lg:grid-cols-[232px_minmax(0,1fr)]">
      <nav aria-label={copy('Inbox lists')} className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:block lg:space-y-0.5 lg:self-start lg:rounded-2xl lg:bg-card lg:p-2 lg:shadow-sm">
        <p className="hidden px-2.5 pt-1 pb-1.5 text-xs text-muted-foreground lg:block">{copy('Waiting on you, 48 hours each')}</p>
        {QUEUES.filter((entry) => entry.id !== 'no-hours').map(item)}
        <p className="hidden px-2.5 pt-3 pb-1.5 text-xs text-muted-foreground lg:block">{copy('When you have time')}</p>
        {QUEUES.filter((entry) => entry.id === 'no-hours').map(item)}
      </nav>
      <div ref={content} className="min-w-0 space-y-4">
        {queue === 'corrections' && <Corrections canWrite={canWrite} />}
        {queue === 'reports' && <Reports canWrite={canWrite} />}
        {queue === 'renewals' && <RenewalsPage canWrite={canWrite} />}
        {queue === 'complete-to-publish' && <LegacyCard title="Complete to publish"><CompleteToPublish /></LegacyCard>}
        {queue === 'missing-price' && <LegacyCard title="Missing price"><MissingCheck check="price" /></LegacyCard>}
        {queue === 'no-hours' && <PlacesWithoutHours />}
        {queue === 'owner-requests' && <OwnerRequests canWrite={canWrite} />}
        {queue === 'photos' && <LegacyCard title="Owner photos"><PendingPhotos canWrite={canWrite} /></LegacyCard>}
        {queue === 'lister-documents' && <GoTo title="Host papers" text="ID and license papers sent by hosts wait in the Marketplace." href="/dashboard/marketplace?tab=listers&listers-kyc=pending" action="Review the papers" />}
        {queue === 'trip-reports' && <GoTo title="Trip reports" text="Customer reports about trips are closed in the Marketplace." href="/dashboard/marketplace?tab=reports" action="Open trip reports" />}
        {empty && nextQueue && <KitButton variant="soft" size="sm" data-ro-allow="true" onClick={() => open(nextQueue.id)}>{copy('Next')}: {copy(nextQueue.label)} ({counts?.[nextQueue.count]})</KitButton>}
      </div>
    </div>
  </div>;
}

/** J/K select the next or previous item in the open queue; A and R press its apply and reject buttons. */
function useInboxKeys(content: React.RefObject<HTMLDivElement | null>) {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.metaKey || event.ctrlKey || event.altKey || target?.closest('input, textarea, select, [contenteditable=true]') || document.querySelector('[role="dialog"]')) return;
      const rows = Array.from(content.current?.querySelectorAll<HTMLElement>('[data-inbox-row]') ?? []);
      if (!rows.length) return;
      const current = rows.findIndex((row) => row.dataset.selected === 'true');
      const key = event.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        event.preventDefault();
        const at = Math.max(0, Math.min(rows.length - 1, current < 0 ? 0 : current + (key === 'j' ? 1 : -1)));
        rows.forEach((row, index) => { row.dataset.selected = String(index === at); });
        rows[at].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      } else if ((key === 'a' || key === 'r') && current >= 0) {
        const button = rows[current].querySelector<HTMLButtonElement>(`[data-key="${key}"]`);
        if (button) { event.preventDefault(); button.click(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [content]);
}

/** Skeleton cards shaped like the queue's cards: never a centred spinner (vimpeccable §0b). */
function SkeletonCards({ cards = 4 }: { cards?: number }) {
  return <div className="grid grid-cols-1 gap-3 min-[1280px]:grid-cols-2 min-[1920px]:grid-cols-3">
    {Array.from({ length: cards }, (_, i) => (
      <div key={i} role="status" className="rounded-2xl bg-grouped p-4">
        <span className="block h-4 w-1/3 animate-pulse rounded-full bg-fill-strong motion-reduce:animate-none" />
        <span className="mt-3 block h-9 animate-pulse rounded-xl bg-fill-strong motion-reduce:animate-none" style={{ width: '88%' }} />
        <span className="mt-2 block h-9 animate-pulse rounded-xl bg-fill-strong motion-reduce:animate-none" style={{ width: '64%' }} />
      </div>
    ))}
  </div>;
}

/**
 * A list card: skeleton cards, a missing route (backend not deployed yet), an error with Try again,
 * an empty state that teaches the next step, or rows; the count is the server's, shown as a chip.
 * Rows render through `render` in the queue's grid (1 column, 2 from 1280 px, 3 from 1920 px).
 */
function InboxList<T>({ title, empty, resource, render, more }: { title: string; empty: string; resource: ReturnType<typeof useSubscriberResource<InboxPage<T>>>; render: (rows: T[]) => React.ReactNode; more?: () => void }) {
  const copy = useDashboardCopy();
  const rows = resource.data?.rows ?? [];
  const total = resource.data?.total ?? 0;
  const status = resource.error instanceof AdminApiError ? resource.error.status : 0;
  return <section aria-label={copy(title)} className="min-w-0 space-y-3">
    <header className="flex flex-wrap items-center gap-2">
      <h2 className="text-title font-bold">{copy(title)}</h2>
      {total > 0 && <Chip tone="neutral" className="tabular-nums">{total}</Chip>}
    </header>
    {resource.loading ? <SkeletonCards />
      : status === 404 ? <p className="text-sm text-muted-foreground">{copy('This list is not on the server yet. It fills in here as soon as the backend sends it.')}</p>
      : status === 503 ? <p className="text-sm text-muted-foreground">{copy('This list is switched off on this server.')}</p>
      : resource.error ? <ErrorState retryLabel={copy('Try again')} message={copy('Could not load this list.')} onRetry={() => { void resource.refetch(); }} />
      : !rows.length ? <EmptyState title={copy(empty)} />
      : <div className="grid grid-cols-1 gap-3 min-[1280px]:grid-cols-2 min-[1920px]:grid-cols-3">{render(rows)}{more && rows.length < total && <KitButton variant="soft" className="col-span-full w-fit" data-ro-allow="true" onClick={more}>{copy('Show the next 100')}</KitButton>}</div>}
  </section>;
}

/** Age since it arrived, with the clock icon; past the 48 h promise the words say so (never colour alone). */
function Age({ createdAt }: { createdAt: string }) {
  const { text, lang } = useSubscriberText();
  const [now, setNow] = React.useState(() => Date.now());
  // The 48 h promise turns red while the page stays open.
  React.useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);
  const hours = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 3_600_000));
  const late = hours >= PROMISE_HOURS;
  const age = hours < 1 ? text('Under 1 hour ago', 'من أقل من ساعة') : hours < 48 ? text(`${hours} h ago`, `من ${hours} ساعة`) : text(`${Math.floor(hours / 24)} days ago`, `من ${Math.floor(hours / 24)} يوم`);
  const full = new Intl.DateTimeFormat(lang === 'ar' ? AR_LOCALE : 'en-US', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short', hour12: true }).format(new Date(createdAt));
  return <CardMeta>
    <Chip tone={late ? 'carnelian' : 'basalt'} icon={<Clock aria-hidden />} title={full}>{age}</Chip>
    {late && <Chip tone="carnelian" title={full}>{text('Past the 48 h promise', 'تعدّى وعد الـ 48 ساعة')}</Chip>}
  </CardMeta>;
}

export const KIND_LABELS: Record<CorrectionRow['kind'], string> = { hours: 'Hours', location: 'Location', phone: 'Phone', closed: 'Closed for good', photos: 'Photos', prices: 'Prices', name: 'Name', other: 'Something else' };
const SOURCE_LABELS: Record<CorrectionRow['source'], string> = { visit: 'Was there', staff: 'Works there', online: 'Saw it online' };

/**
 * The Apply and Reject dialogs of one customer correction. The Inbox and a place's Quality tab open
 * the same ones, on the same rows. `name` (the Inbox passes the place's name) only makes the success
 * toast name the place; without it the words are exactly as before.
 */
export function correctionDialogs(copy: (value: string) => string, id: string, refetch: () => Promise<unknown>, name?: string): { apply: ActionSpec; reject: ActionSpec } {
  const decide = async (run: () => Promise<unknown>, done: (result: unknown) => string) => {
    let result: unknown;
    try { result = await run(); }
    catch (caught) {
      if (caught instanceof AdminApiError && caught.status === 409) { void refetch(); throw new Error(copy('Someone already decided this correction.')); }
      throw caught;
    }
    toast.success(copy(done(result)));
    await refetch();
  };
  return {
    apply: { title: copy('Apply this correction?'), description: copy('A clear phone, name, pin or full week of hours replaces the place’s value at once. Anything else is marked applied, and you make the change on the place page.'), submit: () => decide(() => applyCorrection(id), (result) => {
      const written = (result as { written?: boolean } | null)?.written;
      if (name) return written ? copy('Applied to {name}. Live on the website now.').replace('{name}', name) : copy('Marked {name} as applied. Nothing was written to the place: make the change on the place page.').replace('{name}', name);
      return written ? 'Applied. Live on the website now.' : 'Marked as applied. Nothing was written to the place: make the change on the place page.';
    }) },
    reject: { title: copy('Reject this correction?'), description: copy('Your reply is kept with the correction. The sender cannot read replies yet.'), fields: [{ name: 'reply', label: copy('Reply (one line)'), required: true }], submit: (values) => decide(() => rejectCorrection(id, String(values.reply).trim()), () => name ? copy('Rejected {name}. Your reply is kept with it.').replace('{name}', name) : 'Rejected. Your reply is kept with it.') },
  };
}

function Corrections({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const { pick } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadInbox<CorrectionRow>('corrections', pages), [pages]);
  const resource = useSubscriberResource(load);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  // The pressed queue's Apply pill stays busy while its dialog talks to the server.
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const decide = (row: CorrectionRow, spec: ActionSpec) => setAction({ ...spec, submit: async (values, key) => { setSavingId(row.id); try { await spec.submit(values, key); } finally { setSavingId(null); } } });
  const dialogs = (row: CorrectionRow) => correctionDialogs(copy, row.id, resource.refetch, pick(row.placeName ?? '', row.placeNameEn ?? null) || copy('Place'));
  return <>
    <InboxList title="Corrections" empty="No corrections waiting. New ones land here." resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const place = pick(row.placeName ?? '', row.placeNameEn ?? null) || copy('Place');
      const busy = savingId === row.id;
      return <QueueCard key={row.id} className="space-y-3">
        <CardHead
          name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}`}>{place}</Link>}
          chips={<>
            <Chip tone="lapis">{copy(KIND_LABELS[row.kind] ?? 'Something else')}</Chip>
            {(row.placeOpen ?? 1) > 1 && <Chip tone="neutral" className="tabular-nums">{row.placeOpen} {copy('open corrections')}</Chip>}
          </>}
          actions={canWrite && <>
            <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => decide(row, dialogs(row).apply)}>{copy('Apply')}</KitButton>
            <KitButton variant="soft" size="sm" data-key="r" icon={<X aria-hidden />} disabled={busy} onClick={() => decide(row, dialogs(row).reject)}>{copy('Reject')}</KitButton>
          </>}
        />
        <div className="hm-grp">
          <div className="flex min-h-[2.375rem] items-center gap-3 px-3 py-1.5">
            <span className="w-24 shrink-0 text-meta text-tertiary">{copy('Now')}</span>
            <div className="min-w-0 flex-1 text-body tabular-nums"><SubmissionValue value={row.current} /></div>
          </div>
          <div className="flex min-h-[2.375rem] items-center gap-3 px-3 py-1.5">
            <span className="w-24 shrink-0 text-meta text-tertiary">{copy('Suggested')}</span>
            <div className="min-w-0 flex-1 text-body tabular-nums font-medium"><SubmissionValue value={row.answer} /></div>
          </div>
        </div>
        <SubmissionMedia media={row.media ?? []} photoUrl={row.photoUrl} />
        <CardMeta>
          <Chip tone="faience">{copy(SOURCE_LABELS[row.source] ?? 'Saw it online')}</Chip>
          {row.reporter && <Chip tone="neutral" className="tabular-nums">{copy('{sent} sent · {applied} applied · {rejected} rejected').replace('{sent}', String(row.reporter.total)).replace('{applied}', String(row.reporter.applied)).replace('{rejected}', String(row.reporter.rejected))}</Chip>}
          <Age createdAt={row.createdAt} />
        </CardMeta>
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

const REPORT_LABELS: Record<AppReportRow['kind'], string> = { bug: 'Something broke', wrong: 'Wrong information', slow: 'Slow', account: 'Saved places', idea: 'An idea', other: 'Something else' };

function Reports({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadInbox<AppReportRow>('reports', pages), [pages]);
  const resource = useSubscriberResource(load);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const close = (row: AppReportRow) => setAction({
    title: copy('Close this report?'),
    description: copy('A reply is optional and kept with the report. The sender cannot read replies yet.'),
    fields: [{ name: 'reply', label: copy('Reply (optional)') }],
    submit: async (values) => {
      setSavingId(row.id);
      try {
        try { await closeReport(row.id, String(values.reply ?? '').trim()); }
        catch (caught) { if (caught instanceof AdminApiError && caught.status === 409) { void resource.refetch(); throw new Error(copy('Someone already closed this report.')); } throw caught; }
        toast.success(copy('Closed.'));
        await resource.refetch();
      } finally { setSavingId(null); }
    },
  });
  return <>
    <InboxList title="Reports" empty="No reports are waiting." resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const busy = savingId === row.id;
      return <QueueCard key={row.id} className="space-y-3">
        <CardHead
          name={copy(REPORT_LABELS[row.kind] ?? 'Something else')}
          actions={canWrite && <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => close(row)}>{copy('Close')}</KitButton>}
        />
        <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.text}</p>
        <SubmissionMedia media={row.media ?? []} photoUrl={row.photoUrl} />
        <CardMeta>
          <Age createdAt={row.createdAt} />
          {deviceText(row.device) && <Chip tone="basalt"><span dir="ltr">{deviceText(row.device)}</span></Chip>}
        </CardMeta>
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

function PlacesWithoutHours() {
  const copy = useDashboardCopy();
  const { pick } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadInbox<NoHoursRow>('no_hours', pages), [pages]);
  const resource = useSubscriberResource(load);
  return <InboxList title="Places without hours" empty="Every live place has its opening hours." resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => (
    <QueueCard key={row.id}>
      <CardHead
        name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.id}`}>{pick(row.name, row.nameEn ?? null) || copy('Place')}</Link>}
        actions={<Link className={buttonClass({ variant: 'soft', size: 'sm' })} data-ro-allow="true" href={`/dashboard/places/${row.id}?tab=hours`}>{copy('Add hours')}</Link>}
      />
    </QueueCard>
  ))} />;
}

const REQUEST_LABELS: Record<'category' | 'location' | 'city' | 'other', string> = { category: 'Change the category', location: 'Move the pin', city: 'Change the city', other: 'Something else' };

function OwnerRequests({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const { pick } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadSubmissions({ type: 'owner_request', status: 'open', sort: 'oldest' }, pages, 100), [pages]);
  const resource = useSubscriberResource(load);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const reply = (row: SubmissionRow, state: 'done' | 'declined') => setAction({
    title: copy(state === 'done' ? 'Mark this request done?' : 'Decline this request?'),
    description: copy('The owner sees your reply in the portal.'),
    destructive: state === 'declined',
    fields: [{ name: 'reply', label: copy('Reply (one line)'), required: true }],
    submit: async (values) => {
      setSavingId(row.id);
      try { await replyOwnerRequest(row.id, state, String(values.reply).trim()); toast.success(copy('Reply sent to the owner.')); await resource.refetch(); }
      finally { setSavingId(null); }
    },
  });
  return <>
    <InboxList title="Owner requests" empty="No owner requests are waiting." resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const busy = savingId === row.id;
      return <QueueCard key={row.id} className="space-y-3">
        <CardHead
          name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}`}>{pick(row.placeName ?? '', row.placeNameEn) || copy('Open the place')}</Link>}
          chips={<Chip tone="amethyst">{copy(REQUEST_LABELS[row.kind as keyof typeof REQUEST_LABELS] ?? 'Something else')}</Chip>}
          actions={canWrite && <>
            <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => reply(row, 'done')}>{copy('Done')}</KitButton>
            <KitButton variant="soft" size="sm" data-key="r" icon={<X aria-hidden />} disabled={busy} onClick={() => reply(row, 'declined')}>{copy('Decline')}</KitButton>
          </>}
        />
        <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.detail.message}</p>
        <Age createdAt={row.createdAt} />
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

/** The kit's Sheet/Dialog for the queue confirmations (Apply, Reject, Close, Done, Decline). */
function KitActionDialog({ action, onClose }: { action: ActionSpec | null; onClose: () => void }) {
  return action ? <ActiveKitActionDialog key={`${action.title}-${JSON.stringify(action.fields)}`} action={action} onClose={onClose} /> : null;
}

function ActiveKitActionDialog({ action, onClose }: { action: ActionSpec; onClose: () => void }) {
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const submitting = React.useRef(false);
  const { text, lang } = useSubscriberText();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [values, setValues] = React.useState<Record<string, string | boolean>>(() => Object.fromEntries((action.fields ?? []).map((field) => [field.name, field.value ?? (field.type === 'checkbox' ? false : '')])));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!action || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(''); setFieldErrors({});
    try {
      await action.submit(values, idempotencyKey);
      onClose();
    } catch (caught) {
      const validation = subscriberInlineErrors(caught, lang);
      setFieldErrors(validation.fields); setError(validation.message);
    } finally { submitting.current = false; setBusy(false); }
  };
  return <Sheet open={Boolean(action)} onOpenChange={(open) => { if (!open && !busy) onClose(); }} title={action.title} description={action.description ?? text('Changes are saved only after confirmation.', 'لن يتم حفظ التغييرات إلا بعد التأكيد.')}
    footer={<>
      <KitButton variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</KitButton>
      <KitButton type="submit" form="kit-action-form" variant={action.destructive ? 'danger' : 'primary'} pending={busy}>{busy ? text('Saving…', 'جارٍ الحفظ…') : text('Confirm', 'تأكيد')}</KitButton>
    </>}>
    <form id="kit-action-form" onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        {(action.fields ?? []).map((field: ActionField) => <Field key={field.name} label={field.label} error={fieldErrors[field.name]} required={field.required} optional={!field.required && field.type !== 'checkbox' && undefined}>
          {field.type === 'textarea' ? <textarea className="hm-field" required={field.required} value={String(values[field.name] ?? '')} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />
            : field.type === 'checkbox' ? null
            : <Input type={field.type ?? 'text'} placeholder={field.placeholder} required={field.required} dir={field.type === 'tel' ? 'ltr' : undefined} value={String(values[field.name] ?? '')} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />}
        </Field>)}
      </fieldset>
      {error && <RequestError message={error} />}
    </form>
  </Sheet>;
}

/** Field errors inline under the field (VALIDATION_ERROR), anything else as one plain line. */
function subscriberInlineErrors(error: unknown, lang: 'ar' | 'en') {
  const fields: Record<string, string> = {};
  let message = '';
  if (error instanceof AdminApiError && error.code === 'VALIDATION_ERROR') {
    for (const [name, messageText] of Object.entries(error.fields)) fields[name] = messageText;
  } else if (error instanceof Error && error.message && error.message !== 'Failed to fetch') {
    message = error.message;
  }
  const fallback = lang === 'ar' ? 'تعذر إكمال الطلب. تحقق من الاتصال ثم أعد المحاولة.' : 'Request failed. Check your connection and retry.';
  return { fields, message: message || fallback };
}

/** The queues that keep their own page-level card until phase 2. */
function LegacyCard({ title, children }: { title: string; children: React.ReactNode }) {
  const copy = useDashboardCopy();
  return <section className="min-w-0 space-y-3">
    <header className="flex flex-wrap items-center gap-2"><h2 className="text-title font-bold">{copy(title)}</h2></header>
    <div className="rounded-2xl bg-content p-4 shadow-[0_0_0_1px_var(--line)]">{children}</div>
  </section>;
}

function GoTo({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  const copy = useDashboardCopy();
  return <LegacyCard title={title}>
    <p className="max-w-[72ch] text-sm text-muted-foreground">{copy(text)}</p>
    <Link className={`${buttonClass({ variant: 'soft' })} mt-3`} data-ro-allow="true" href={href}>{copy(action)}</Link>
  </LegacyCard>;
}
