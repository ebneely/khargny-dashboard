'use client';

// The review queues the Applications desk opens (b43 W17): the queue code that lived in
// inbox-page.tsx moved here unchanged — Corrections, Reports, Owner requests and Places without
// hours, with the pieces they share (InboxList, useInboxKeys, correctionDialogs, KIND_LABELS).
// No function exists twice: the Applications rail renders these; the temporary Inbox page
// (until its notifications job) imports them too.
import * as React from 'react';
import Link from '@/components/lang-link';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button as KitButton, buttonClass } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { EmptyState, ErrorState } from '@/components/hallmark/feedback';
import { useDashboardCopy } from './dashboard-text';
import { Age, CARD_GRID, CardHead, CardMeta, DecidedMeta, KitActionDialog, OutcomeChip, QueueCard, QueueViewSegmented, SkeletonCards } from './inbox-cards';
import { useSubscriberText, type ActionSpec } from './subscriber-ui';
import { AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { applyCorrection, closeReport, loadInbox, rejectCorrection, replyOwnerRequest, type AppReportRow, type CorrectionRow, type InboxPage, type NoHoursRow } from '@/lib/api/inbox';
import { loadSubmissions, type SubmissionRow } from '@/lib/api/submissions';
import { rowWaiting, type QueueView } from '@/lib/queue-view';
import { SubmissionValue } from './submission-value';
import { SubmissionMedia } from './submission-media';
import { deviceText } from './submissions-page';

/** J/K select the next or previous item in the open queue; A and R press its apply and reject buttons. */
export function useInboxKeys(content: React.RefObject<HTMLDivElement | null>) {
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

/**
 * A list card: skeleton cards, a missing route (backend not deployed yet), an error with Try again,
 * an empty state that teaches the next step, or rows; the count is the server's, shown as a chip.
 * Rows render through `render` in the queue's grid (1 column, 2 from 1280 px, 3 from 1920 px).
 * `actions` is the header's end edge: the queue's view switch lives there (b43 W21).
 */
export function InboxList<T>({ title, empty, resource, render, more, actions }: { title: string; empty: string; resource: ReturnType<typeof useSubscriberResource<InboxPage<T>>>; render: (rows: T[]) => React.ReactNode; more?: () => void; actions?: React.ReactNode }) {
  const copy = useDashboardCopy();
  const rows = resource.data?.rows ?? [];
  const total = resource.data?.total ?? 0;
  const status = resource.error instanceof AdminApiError ? resource.error.status : 0;
  return <section aria-label={copy(title)} className="min-w-0 space-y-3">
    <header className="flex flex-wrap items-center gap-2">
      <h2 className="text-title font-bold">{copy(title)}</h2>
      {total > 0 && <Chip tone="neutral" className="tabular-nums">{total}</Chip>}
      {actions && <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    {resource.loading ? <SkeletonCards />
      : status === 404 ? <p className="text-sm text-muted-foreground">{copy('This list is not on the server yet. It fills in here as soon as the backend sends it.')}</p>
      : status === 503 ? <p className="text-sm text-muted-foreground">{copy('This list is switched off on this server.')}</p>
      : resource.error ? <ErrorState retryLabel={copy('Try again')} message={copy('Could not load this list.')} onRetry={() => { void resource.refetch(); }} />
      : !rows.length ? <EmptyState title={copy(empty)} />
      : <div className={CARD_GRID}>{render(rows)}{more && rows.length < total && <KitButton variant="soft" className="col-span-full w-fit" data-ro-allow="true" onClick={more}>{copy('Show the next 100')}</KitButton>}</div>}
  </section>;
}

export const KIND_LABELS: Record<CorrectionRow['kind'], string> = { hours: 'Hours', location: 'Location', phone: 'Phone', closed: 'Closed for good', photos: 'Photos', prices: 'Prices', name: 'Name', other: 'Something else' };
const SOURCE_LABELS: Record<CorrectionRow['source'], string> = { visit: 'Was there', staff: 'Works there', online: 'Saw it online' };
/** The state values a corrections row carries once it is decided (b43 W21). */
const CORRECTIONS_DONE = ['applied', 'rejected'];
/** The state values a report row carries once it is closed (b43 W21). */
const REPORTS_DONE = ['closed'];
/** The state values an owner request row carries once it is answered (b43 W21). */
const OWNER_REQUESTS_DONE = ['done', 'declined'];

/** The per-view empty title of the copy-based queues (translated in lib/inbox-copy.ts). */
const queueEmptyCopy = (view: QueueView) => view === 'waiting' ? 'Nothing waiting.' : view === 'done' ? 'Nothing decided yet.' : 'Nothing here yet.';

/**
 * The Apply and Reject dialogs of one customer correction. The review desk and a place's Quality tab open
 * the same ones, on the same rows. `name` (the desk passes the place's name) only makes the success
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

export function Corrections({ canWrite, view = 'waiting', onViewChange }: { canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const copy = useDashboardCopy();
  const { pick } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadInbox<CorrectionRow>('corrections', pages, view), [pages, view]);
  const resource = useSubscriberResource(load);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  // The pressed queue's Apply pill stays busy while its dialog talks to the server.
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const decide = (row: CorrectionRow, spec: ActionSpec) => setAction({ ...spec, submit: async (values, key) => { setSavingId(row.id); try { await spec.submit(values, key); } finally { setSavingId(null); } } });
  const dialogs = (row: CorrectionRow) => correctionDialogs(copy, row.id, resource.refetch, pick(row.placeName ?? '', row.placeNameEn ?? null) || copy('Place'));
  return <>
    <InboxList title="Corrections" empty={queueEmptyCopy(view)} actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />} resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const place = pick(row.placeName ?? '', row.placeNameEn ?? null) || copy('Place');
      const busy = savingId === row.id;
      // A decided row is history: its outcome chip, the decided date and the reply, and no buttons.
      const done = !rowWaiting(row.status, CORRECTIONS_DONE);
      return <QueueCard key={row.id} className="space-y-3" keyboard={!done}>
        <CardHead
          name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}`}>{place}</Link>}
          chips={<>
            {done && <OutcomeChip state={row.status} />}
            <Chip tone="lapis">{copy(KIND_LABELS[row.kind] ?? 'Something else')}</Chip>
            {(row.placeOpen ?? 1) > 1 && <Chip tone="neutral" className="tabular-nums">{row.placeOpen} {copy('open corrections')}</Chip>}
          </>}
          actions={canWrite && !done && <>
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
        {done && <DecidedMeta decidedAt={row.decidedAt} note={row.reply} />}
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

const REPORT_LABELS: Record<AppReportRow['kind'], string> = { bug: 'Something broke', wrong: 'Wrong information', slow: 'Slow', account: 'Saved places', idea: 'An idea', other: 'Something else' };

export function Reports({ canWrite, view = 'waiting', onViewChange }: { canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const copy = useDashboardCopy();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadInbox<AppReportRow>('reports', pages, view), [pages, view]);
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
    <InboxList title="Reports" empty={queueEmptyCopy(view)} actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />} resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const busy = savingId === row.id;
      // A closed report is history: its outcome chip, the decided date and the reply, and no button.
      const done = !rowWaiting(row.status, REPORTS_DONE);
      return <QueueCard key={row.id} className="space-y-3" keyboard={!done}>
        <CardHead
          name={copy(REPORT_LABELS[row.kind] ?? 'Something else')}
          chips={done && <OutcomeChip state={row.status} />}
          actions={canWrite && !done && <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => close(row)}>{copy('Close')}</KitButton>}
        />
        <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.text}</p>
        <SubmissionMedia media={row.media ?? []} photoUrl={row.photoUrl} />
        <CardMeta>
          <Age createdAt={row.createdAt} />
          {deviceText(row.device) && <Chip tone="basalt"><span dir="ltr">{deviceText(row.device)}</span></Chip>}
        </CardMeta>
        {done && <DecidedMeta decidedAt={row.decidedAt} note={row.reply} />}
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

export function PlacesWithoutHours() {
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

const REQUEST_LABELS: Record<'category' | 'location' | 'city' | 'other', string> = { category: 'Change the activity', location: 'Move the pin', city: 'Change the city', other: 'Something else' };

export function OwnerRequests({ canWrite, view = 'waiting', onViewChange }: { canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const copy = useDashboardCopy();
  const { pick } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  // /admin/submissions has no `view` (the backend refuses unknown params): the view maps to its own status filter;
  // waiting oldest first as today, done and all newest first.
  const load = React.useCallback(() => loadSubmissions(view === 'done' ? { type: 'owner_request' as const, status: 'closed' as const } : view === 'all' ? { type: 'owner_request' as const } : { type: 'owner_request' as const, status: 'open' as const, sort: 'oldest' as const }, pages, 100), [view, pages]);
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
    <InboxList title="Owner requests" empty={queueEmptyCopy(view)} actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />} resource={resource} more={() => setPages(pages + 1)} render={(rows) => rows.map((row) => {
      const busy = savingId === row.id;
      // An answered request is history: its outcome chip, the decided date and the reply, and no buttons.
      const done = row.waiting === false || !rowWaiting(row.status, OWNER_REQUESTS_DONE);
      return <QueueCard key={row.id} className="space-y-3" keyboard={!done}>
        <CardHead
          name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}`}>{pick(row.placeName ?? '', row.placeNameEn) || copy('Open the place')}</Link>}
          chips={<>
            {done && <OutcomeChip state={row.status} />}
            <Chip tone="amethyst">{copy(REQUEST_LABELS[row.kind as keyof typeof REQUEST_LABELS] ?? 'Something else')}</Chip>
          </>}
          actions={canWrite && !done && <>
            <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => reply(row, 'done')}>{copy('Done')}</KitButton>
            <KitButton variant="soft" size="sm" data-key="r" icon={<X aria-hidden />} disabled={busy} onClick={() => reply(row, 'declined')}>{copy('Decline')}</KitButton>
          </>}
        />
        <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.detail.message}</p>
        <Age createdAt={row.createdAt} />
        {done && <DecidedMeta decidedAt={row.decidedAt} note={row.reply} />}
      </QueueCard>;
    })} />
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}
