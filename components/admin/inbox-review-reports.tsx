'use client';

// W67 row 21: the Inbox channel "Review reports". A customer or an organizer flagged a trip review; the
// team hides it (with a reason), restores a hidden one, or closes the report and leaves the review up.
// All (default) lists the waiting reports first, then the closed ones; only Waiting counts in the badge.
import * as React from 'react';
import Link from '@/components/lang-link';
import { EyeOff, RotateCcw, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { orderReports, reviewReportsApi, type ReviewReport } from '@/lib/api/review-reports';
import { DateCell } from './date-cell';
import { Age, CardHead, CardMeta, KitActionDialog, QueueCard, QueueSection } from './inbox-cards';
import { useSubscriberText, type ActionSpec } from './subscriber-ui';

type View = 'all' | 'open' | 'closed';

async function loadReports(view: View): Promise<ReviewReport[]> {
  if (view !== 'all') return reviewReportsApi.list(view);
  const [open, closed] = await Promise.all([reviewReportsApi.list('open'), reviewReportsApi.list('closed')]);
  return orderReports(open, closed);
}

export function ReviewReports({ canWrite }: { canWrite: boolean }) {
  const { text } = useSubscriberText();
  const [view, setView] = React.useState<View>('all');
  const load = React.useCallback(() => loadReports(view), [view]);
  const resource = useSubscriberResource(load);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const rows = resource.data ?? [];
  const waiting = rows.filter((row) => row.status === 'open').length;
  const run = async (row: ReviewReport, write: () => Promise<unknown>, done: string) => {
    setBusyId(row.id);
    try { await write(); toast.success(done); await resource.refetch(); }
    catch (caught) {
      if (caught instanceof AdminApiError && caught.status === 404) { void resource.refetch(); throw new Error(text('This report or review is gone. The list is refreshed.', 'البلاغ أو التقييم ده مش موجود. القائمة اتحدّثت.')); }
      throw caught;
    } finally { setBusyId(null); }
  };
  const hide = (row: ReviewReport) => setAction({
    title: text('Hide this review?', 'تخفي التقييم ده؟'),
    description: text('It leaves the trip and the organizer pages and stops counting in their stars. Every open report on it closes.', 'هيختفي من صفحة الرحلة والمنظّم ومش هيتحسب في النجوم. وكل البلاغات المفتوحة عليه هتتقفل.'),
    destructive: true,
    fields: [{ name: 'reason', label: text('Reason (kept with the review)', 'السبب (بيتحفظ مع التقييم)'), required: true, type: 'textarea' }],
    submit: (values) => run(row, () => reviewReportsApi.hide(row.review.id, String(values.reason).trim()), text('The review is hidden.', 'التقييم اتخفى.')),
  });
  const restore = (row: ReviewReport) => setAction({
    title: text('Show this review again?', 'ترجّع التقييم يظهر؟'),
    description: text('It shows on the trip and organizer pages again and counts in their stars.', 'هيظهر تاني في صفحة الرحلة والمنظّم وهيتحسب في النجوم.'),
    submit: () => run(row, () => reviewReportsApi.restore(row.review.id), text('The review shows again.', 'التقييم رجع يظهر.')),
  });
  const close = (row: ReviewReport) => setAction({
    title: text('Close this report?', 'تقفل البلاغ ده؟'),
    description: text('The review stays up as it is. Only this report closes.', 'التقييم هيفضل زي ما هو. البلاغ ده بس اللي هيتقفل.'),
    submit: () => run(row, () => reviewReportsApi.close(row.id), text('Report closed.', 'البلاغ اتقفل.')),
  });
  return <>
    <QueueSection title={text('Review reports', 'بلاغات التقييمات')} count={waiting} loading={resource.loading && !resource.data}
      error={resource.error ? text('Could not load this list.', 'تعذر تحميل هذه القائمة.') : null} onRetry={() => { void resource.refetch(); }}
      actions={<Segmented size="sm" label={text('Report state', 'حالة البلاغ')} value={view} onChange={setView} options={[
        { value: 'all', label: text('All', 'الكل') },
        { value: 'open', label: text('Waiting', 'مستني') },
        { value: 'closed', label: text('Closed', 'اتقفل') },
      ]} />}
      empty={!rows.length ? {
        title: view === 'closed' ? text('No closed reports yet.', 'مفيش بلاغات مقفولة لسه.') : text('No review reports waiting.', 'مفيش بلاغات تقييمات مستنية.'),
        body: text('When a customer or an organizer reports a trip review, it lands here.', 'لما عميل أو منظّم يبلّغ عن تقييم رحلة، البلاغ بيوصل هنا.'),
      } : null}>
      {rows.map((row) => <ReportCard key={row.id} row={row} canWrite={canWrite} busy={busyId === row.id} onHide={() => hide(row)} onRestore={() => restore(row)} onClose={() => close(row)} />)}
    </QueueSection>
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

function Stars({ value, label }: { value: number | null; label: string }) {
  const { text } = useSubscriberText();
  if (value === null) return null;
  return <span className="inline-flex items-center gap-1.5">
    <span className="text-meta text-tertiary">{label}</span>
    <span role="img" aria-label={text(`${value} of 5 stars`, `${value} من 5 نجوم`)} className="inline-flex gap-0.5">
      {Array.from({ length: 5 }, (_, i) => <Star key={i} aria-hidden className={`size-3.5 ${i < value ? 'fill-amber text-amber' : 'text-tertiary'}`} />)}
    </span>
  </span>;
}

function ReportCard({ row, canWrite, busy, onHide, onRestore, onClose }: { row: ReviewReport; canWrite: boolean; busy: boolean; onHide: () => void; onRestore: () => void; onClose: () => void }) {
  const { text } = useSubscriberText();
  const hidden = row.review.status === 'hidden';
  const open = row.status === 'open';
  return <QueueCard className="space-y-3">
    <CardHead
      name={<bdi>{row.tripTitle}</bdi>}
      chips={<>
        <Chip tone={open ? 'amber' : 'basalt'}>{open ? text('Waiting', 'مستني') : text('Closed', 'اتقفل')}</Chip>
        {hidden && <Chip tone="carnelian">{text('Review hidden', 'التقييم مخفي')}</Chip>}
      </>}
      actions={canWrite && <>
        {hidden
          ? <Button variant="soft" size="sm" icon={<RotateCcw aria-hidden />} pending={busy} disabled={busy} onClick={onRestore}>{text('Restore', 'رجّعه')}</Button>
          : <Button variant="primary" size="sm" data-key="a" icon={<EyeOff aria-hidden />} pending={busy} disabled={busy} onClick={onHide}>{text('Hide', 'اخفيه')}</Button>}
        {open && !hidden && <Button variant="soft" size="sm" data-key="r" icon={<X aria-hidden />} disabled={busy} onClick={onClose}>{text('Close report', 'اقفل البلاغ')}</Button>}
      </>}
    />
    <div className="space-y-2 rounded-xl bg-grouped p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Stars value={row.review.tripStars} label={text('Trip', 'الرحلة')} />
        <Stars value={row.review.hostStars} label={text('Organizer', 'المنظّم')} />
        <span className="hm-meta"><bdi>{row.customerName}</bdi></span>
      </div>
      {row.review.tripText && <p dir="auto" className="hm-msg text-body">{row.review.tripText}</p>}
      {row.review.hostText && <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.review.hostText}</p>}
      {!row.review.tripText && !row.review.hostText && <p className="hm-meta">{text('Stars only, no words.', 'نجوم بس، من غير كلام.')}</p>}
      {row.review.hostTags && row.review.hostTags.length > 0 && <CardMeta>{row.review.hostTags.map((tag) => <Chip key={tag} tone="neutral">{tag}</Chip>)}</CardMeta>}
    </div>
    <div className="hm-grp">
      <Row label={row.reporterKind === 'agency' ? text('Organizer says', 'المنظّم بيقول') : text('Customer says', 'العميل بيقول')}><bdi className="text-body">{row.reason}</bdi></Row>
      <Row label={text('Organizer', 'المنظّم')}><Link className="hm-link" href={`/dashboard/marketplace/hosts/${row.agencyId}`}><bdi>{row.agencyName}</bdi></Link></Row>
      {hidden && row.review.hiddenReason && <Row label={text('Hidden because', 'اتخفى عشان')}><bdi className="text-body">{row.review.hiddenReason}</bdi></Row>}
      {row.closedAt && <Row label={text('Closed', 'اتقفل')}><DateCell value={row.closedAt} /></Row>}
    </div>
    <Age createdAt={row.createdAt} />
  </QueueCard>;
}
