'use client';

// The Inbox queue "Owner events": events a place owner added from the portal, waiting for the team to publish or reject.
import * as React from 'react';
import Link from '@/components/lang-link';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Field, TextArea } from '@/components/hallmark/fields';
import { Row } from '@/components/hallmark/list';
import { Sheet } from '@/components/hallmark/sheet';
import { AdminApiError } from '@/lib/api/admin-client';
import { approveEvent, loadEventQueue, rejectEvent, type QueueEvent } from '@/lib/api/events';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { decidedTime, rowWaiting, type QueueView } from '@/lib/queue-view';
import { eventWhen } from '@/lib/cairo-time';
import { Age, CardHead, CardMeta, DecidedMeta, OutcomeChip, QueueCard, QueueSection, QueueViewSegmented, queueEmptyTitle } from './inbox-cards';
import { priceLabel } from './place-events-tab';
import { useSubscriberText } from './subscriber-ui';

/** The state values a queue event carries once it is decided (b43 W21). */
const EVENTS_DONE = ['published', 'rejected', 'cancelled'];

/** Pages are 50, oldest first; `pages` pages are read in order by following each nextCursor. */
async function loadPages(pages: number, view?: QueueView) {
  const items: QueueEvent[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < pages; page++) {
    const result: { items: QueueEvent[]; nextCursor: string | null } = await loadEventQueue(cursor, view);
    items.push(...result.items);
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return { items, nextCursor: cursor };
}

export function OwnerEvents({ canWrite, view = 'waiting', onViewChange }: { canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const { text, pick, lang } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => loadPages(pages, view), [pages, view]);
  const resource = useSubscriberResource(load);
  // Decided cards leave the list at once; the list is read again only when "Load more" asks for the next page.
  const [gone, setGone] = React.useState<string[]>([]);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [rejecting, setRejecting] = React.useState<QueueEvent | null>(null);
  const rows = (resource.data?.items ?? []).filter((row) => !gone.includes(row.id));
  const next = resource.data?.nextCursor ?? null;
  const title = (row: QueueEvent) => pick(row.titleAr, row.titleEn) || row.titleAr;
  const approve = async (row: QueueEvent) => {
    setBusyId(row.id);
    try { await approveEvent(row.id); setGone((ids) => [...ids, row.id]); toast.success(text(`Published “${title(row)}”.`, `اتنشرت “${title(row)}”.`)); }
    catch (caught) { toast.error(caught instanceof AdminApiError ? caught.message : text('Could not approve. Try again.', 'تعذر القبول. حاول تاني.')); }
    finally { setBusyId(null); }
  };
  return <>
    <QueueSection title={text('Owner events', 'فعاليات الملاك')} count={rows.length} loading={resource.loading} error={resource.error ? text('Could not load this list.', 'تعذر تحميل هذه القائمة.') : null} onRetry={() => { void resource.refetch(); }}
      actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />}
      empty={!rows.length && !next ? { title: queueEmptyTitle(view, text), body: text('Owners add events from their portal.', 'الملاك بيضيفوها من بوابتهم.') } : null}>
      {rows.map((row) => {
        const busy = busyId === row.id;
        // A decided event is history: its outcome chip, the decided date and the reason, and no buttons.
        const done = !rowWaiting(row.status, EVENTS_DONE);
        return <QueueCard key={row.id} className="space-y-3" keyboard={!done}>
          <CardHead
            name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}?tab=events`}>{pick(row.placeName, row.placeNameEn) || row.placeName}</Link>}
            chips={<>{row.ownerName && <Chip tone="amethyst">{row.ownerName}</Chip>}{done && <OutcomeChip state={row.status} />}</>}
            actions={canWrite && !done && <>
              <Button variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => { void approve(row); }}>{text('Approve', 'قبول')}</Button>
              <Button variant="soft" size="sm" data-key="r" icon={<X aria-hidden />} disabled={busy} onClick={() => setRejecting(row)}>{text('Reject', 'رفض')}</Button>
            </>}
          />
          <div className="hm-grp">
            <Row label={text('Cover', 'الغلاف')}>
              {row.imageUrl
                ? <a href={row.imageUrl} target="_blank" rel="noreferrer" className="block w-full max-w-[320px]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- the event's own cover URL from the API */}
                  <img src={row.imageUrl} alt={title(row)} loading="lazy" className="aspect-video w-full rounded-xl bg-fill object-cover" />
                </a>
                : <span className="text-body text-tertiary">{text('No cover', 'من غير غلاف')}</span>}
            </Row>
            <Row label={text('Event', 'الفعالية')}>
              <p className="text-body font-medium"><bdi>{row.titleAr}</bdi></p>
              {row.titleEn && <p className="text-meta text-hm-secondary"><bdi>{row.titleEn}</bdi></p>}
            </Row>
            <Row label={text('When', 'امتى')}><span className="text-body tabular-nums">{eventWhen(row.startsAt, row.endsAt, lang)}</span></Row>
            <Row label={text('Price', 'السعر')}><span className="text-body tabular-nums">{priceLabel(row.price, text)}</span></Row>
            <Row label={text('Booking', 'الحجز')}>
              {row.bookingUrl || row.bookingPhone
                ? <div className="space-y-0.5 text-body rtl:text-end" dir="ltr">{row.bookingUrl && <p className="break-all">{row.bookingUrl}</p>}{row.bookingPhone && <p className="tabular-nums">{row.bookingPhone}</p>}</div>
                : <span className="text-body text-tertiary">{text('None', 'مفيش')}</span>}
            </Row>
          </div>
          <CardMeta><Age createdAt={row.createdAt} /></CardMeta>
          {done && <DecidedMeta decidedAt={decidedTime(row.reviewedAt, row.updatedAt)} note={row.rejectReason} />}
        </QueueCard>;
      })}
      {next && <Button variant="soft" className="col-span-full w-fit" data-ro-allow="true" onClick={() => setPages(pages + 1)}>{text('Load more', 'عرض المزيد')}</Button>}
    </QueueSection>
    {rejecting && <RejectSheet key={rejecting.id} row={rejecting} title={title(rejecting)} onClose={() => setRejecting(null)} onDone={() => setGone((ids) => [...ids, rejecting.id])} />}
  </>;
}

function RejectSheet({ row, title, onClose, onDone }: { row: QueueEvent; title: string; onClose: () => void; onDone: () => void }) {
  const { text } = useSubscriberText();
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const length = reason.trim().length;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (length < 3) { setError(text('Write at least 3 characters.', 'اكتب 3 حروف على الأقل.')); return; }
    setBusy(true); setError('');
    try { await rejectEvent(row.id, reason.trim()); toast.success(text(`Rejected “${title}”.`, `اترفضت “${title}”.`)); onDone(); onClose(); }
    catch (caught) { setError(caught instanceof AdminApiError && caught.message ? caught.message : text('Could not reject. Try again.', 'تعذر الرفض. حاول تاني.')); }
    finally { setBusy(false); }
  };
  return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }} title={text('Reject this event?', 'رفض هذه الفعالية؟')}
    description={text('The owner sees your reason in the portal.', 'المالك هيشوف السبب في البوابة.')}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</Button>
      <Button type="submit" form="reject-event-form" variant="danger" pending={busy}>{busy ? text('Saving…', 'جارٍ الحفظ…') : text('Reject', 'رفض')}</Button>
    </>}>
    <form id="reject-event-form" onSubmit={submit} noValidate>
      <Field label={text('Reason', 'السبب')} required error={error} htmlFor="reject-reason">
        <TextArea id="reject-reason" rows={4} maxLength={500} value={reason} disabled={busy} onChange={(e) => setReason(e.target.value)} />
        <p className="hm-meta text-end tabular-nums">{length}/500</p>
      </Field>
    </form>
  </Sheet>;
}
