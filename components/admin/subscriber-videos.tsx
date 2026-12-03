'use client';

import { dashboardDateTime } from '@/lib/dashboard-date';
import * as React from 'react';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import Link from '@/components/lang-link';
import { Button as KitButton } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Age, CardHead, CardMeta, DecidedMeta, KitActionDialog, OutcomeChip, QueueCard, QueueSection, QueueViewSegmented, queueEmptyTitle } from './inbox-cards';
import { adminApi } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { decidedTime, type QueueView } from '@/lib/queue-view';
import { mediaSrc, videoError } from '@/lib/video-upload';
import { type ActionSpec, useSubscriberText } from './subscriber-ui';

interface VideoSubmission {
  id: string;
  placeId: string;
  url: string;
  posterUrl: string;
  durationSeconds: number | null;
  moderation: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
  createdAt: string;
  /** Once decided (b43 W21): when the team approved or rejected it. */
  decidedAt?: string | null;
  reviewedAt?: string | null;
}

/** Owners' videos for review, with their history (b43 W21): poster first, plays only when pressed, Approve / Reject with a reason. */
export function PendingVideos({ canWrite, view = 'waiting', onViewChange }: { canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const { text, lang } = useSubscriberText();
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState<string | null>(null);
  const load = React.useCallback(() => adminApi.get<VideoSubmission[]>('/v1/admin/media/video-submissions', view ? { view } : { status: 'pending' }), [view]);
  const resource = useSubscriberResource(load);
  // The pressed pill stays busy until the server answers; a code like VIDEO_ALREADY_REVIEWED is worded in both languages.
  const review = async (row: VideoSubmission, verb: 'approve' | 'reject', body?: unknown) => {
    setBusyId(row.id);
    try {
      await adminApi.post(`/v1/admin/media/video/${row.id}/${verb}`, body);
      toast.success(verb === 'approve' ? text('Video published', 'تم نشر الفيديو') : text('Video rejected', 'تم رفض الفيديو'));
      await resource.refetch();
    } finally { setBusyId(null); }
  };
  const approve = (row: VideoSubmission) => { void review(row, 'approve').catch((error) => { toast.error(videoError(error, lang)); void resource.refetch(); }); };
  const rows = resource.data ?? [];
  return <>
    <QueueSection title={text('Videos to review', 'فيديوهات للمراجعة')} count={rows.length}
      actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />}
      loading={resource.loading && !resource.data} error={resource.error ? text('Could not load the videos.', 'تعذر تحميل الفيديوهات.') : null} onRetry={() => { void resource.refetch(); }}
      empty={!rows.length ? { title: queueEmptyTitle(view, text), body: text('Videos owners send for their places land here, ready to approve.', 'الفيديوهات اللي بيبعتها الملّاك لأماكنهم بتظهر هنا جاهزة للقبول.') } : null}>
      {rows.map((row) => {
        // A decided video is history: its outcome chip, the decided date and the reason, and no buttons.
        const done = row.moderation !== 'pending';
        return <QueueCard key={row.id} className="space-y-3" keyboard={!done}>
        <CardHead name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}`}>{text('Open the place', 'افتح المكان')}</Link>}
          chips={<>{row.durationSeconds !== null && <Chip tone="lapis" className="tabular-nums">{Math.round(row.durationSeconds)} {text('s', 'ث')}</Chip>}{done ? <OutcomeChip state={row.moderation} /> : <Chip tone="amber">{text('Waiting', 'منتظر')}</Chip>}</>} />
        {/* The file is never fetched until pressed: the poster alone (preload none). */}
        {playing === row.id
          ? <video src={mediaSrc(row.url)} poster={mediaSrc(row.posterUrl)} controls autoPlay preload="none" className="aspect-video w-full rounded-md bg-black object-contain" />
          : <button type="button" onClick={() => setPlaying(row.id)} aria-label={text('Play the video', 'شغّل الفيديو')} className="relative block w-full overflow-hidden rounded-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaSrc(row.posterUrl)} alt="" loading="lazy" className="aspect-video w-full object-cover" />
            <span aria-hidden="true" className="absolute inset-0 m-auto flex size-11 items-center justify-center rounded-full bg-black/55 text-white">▶</span>
          </button>}
        <p className="text-meta tabular-nums text-tertiary">{dashboardDateTime(row.createdAt, lang)}</p>
        {canWrite && !done && <div className="flex flex-wrap items-center gap-1.5">
          <KitButton size="sm" variant="primary" data-key="a" icon={<Check aria-hidden />} pending={busyId === row.id} onClick={() => approve(row)}>{text('Approve', 'قبول')}</KitButton>
          <KitButton size="sm" variant="soft" data-key="r" icon={<X aria-hidden />} disabled={busyId === row.id} onClick={() => setAction({ title: text('Reject this video?', 'رفض هذا الفيديو؟'), destructive: true, description: text('The owner sees your reason in the portal.', 'يرى صاحب المكان السبب في البوابة.'), fields: [{ name: 'reason', label: text('Reason', 'السبب'), type: 'textarea', required: true }], submit: async (values) => { await review(row, 'reject', { reason: String(values.reason) }); } })}>{text('Reject', 'رفض')}</KitButton>
        </div>}
        <CardMeta><Age createdAt={row.createdAt} /></CardMeta>
        {done && <DecidedMeta decidedAt={decidedTime(row.decidedAt, row.reviewedAt)} note={row.rejectionReason} />}
      </QueueCard>;
      })}
    </QueueSection>
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}
