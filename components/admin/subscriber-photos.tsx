'use client';

import { dashboardDateTime } from '@/lib/dashboard-date';
import * as React from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Check, X } from 'lucide-react';
import Link from '@/components/lang-link';
import { Button as KitButton } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Age, CardHead, CardMeta, DecidedMeta, KitActionDialog, OutcomeChip, QueueCard, QueueSection, QueueViewSegmented, queueEmptyTitle } from './inbox-cards';
import { adminApi } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { rowWaiting, type QueueView } from '@/lib/queue-view';
import { type ActionSpec, useSubscriberText } from './subscriber-ui';

interface PhotoSubmission {
  id: string;
  placeId: string;
  placeName: string;
  placeNameEn: string | null;
  width: number;
  height: number;
  createdAt: string;
  /** Once decided (b43 W21): the outcome, the rejection reason, and when. */
  status?: string | null;
  rejectionReason?: string | null;
  decidedAt?: string | null;
}

/** The state values a decided photo carries (b43 W21). */
const PHOTOS_DONE = ['approved', 'rejected'];

/** Photos waiting for review: one owner's, or every owner's when subscriberId is left out (Inbox). One kit card per place, its photos as a thumbnail grid. */
export function PendingPhotos({ subscriberId, canWrite, view = 'waiting', onViewChange }: { subscriberId?: string; canWrite: boolean; view?: QueueView; onViewChange?: (view: QueueView) => void }) {
  const { text, lang } = useSubscriberText();
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const load = React.useCallback(() => adminApi.get<PhotoSubmission[]>('/v1/admin/photo-submissions', { ...(subscriberId ? { subscriberId } : {}), ...(view ? { view } : {}) }), [subscriberId, view]);
  const resource = useSubscriberResource(load);
  const placeName = (row: PhotoSubmission) => lang === 'ar' ? row.placeName : row.placeNameEn ?? row.placeName;
  // The pressed photo's pill stays busy until the server answers; the toast names the place.
  const review = async (row: PhotoSubmission, verb: 'approve' | 'reject', body?: unknown) => {
    setBusyId(row.id);
    try {
      await adminApi.post(`/v1/admin/photo-submissions/${row.id}/${verb}`, body);
      const name = placeName(row);
      toast.success(verb === 'approve' ? text(`Photo published for ${name}`, `تم نشر الصورة لـ ${name}`) : text(`Photo rejected for ${name}`, `تم رفض الصورة لـ ${name}`));
      await resource.refetch();
    } finally { setBusyId(null); }
  };
  const approve = (row: PhotoSubmission) => { void review(row, 'approve').catch(() => toast.error(text('Could not publish the photo. Try again.', 'تعذر نشر الصورة. حاول مرة أخرى.'))); };
  const rows = resource.data ?? [];
  const places = [...rows.reduce((groups, row) => groups.set(row.placeId, [...(groups.get(row.placeId) ?? []), row]), new Map<string, PhotoSubmission[]>()).values()].filter((photos) => photos.length > 0);
  return <>
    <QueueSection title={text('Owner photos', 'صور الملّاك')} count={rows.length} loading={resource.loading && !resource.data} error={resource.error ? text('Could not load the photos waiting for review.', 'تعذر تحميل الصور المنتظرة.') : null} onRetry={() => { void resource.refetch(); }}
      actions={onViewChange && <QueueViewSegmented view={view} onChange={onViewChange} />}
      empty={!rows.length ? { title: queueEmptyTitle(view, text), body: text('Photos owners send for their places land here, ready to approve.', 'الصور اللي بيبعتها الملّاك لأماكنهم بتظهر هنا جاهزة للقبول.') } : null}>
      {places.map((photos) => {
        const first = photos[0];
        const oldest = photos.reduce((a, b) => (a.createdAt < b.createdAt ? a : b)).createdAt;
        const waiting = photos.filter((row) => !rowWaiting(row.status, PHOTOS_DONE));
        const firstWaiting = waiting[0];
        const decided = waiting.length === 0;
        // One outcome chip on the head only when every decided photo ended the same way.
        const sameOutcome = decided && photos.every((row) => row.status === first.status);
        return <QueueCard key={first.placeId} className="space-y-3" keyboard={!decided}>
          <CardHead name={<Link className="hm-link font-bold" href={`/dashboard/places/${first.placeId}`}>{placeName(first)}</Link>} chips={<>
            {sameOutcome && <OutcomeChip state={first.status} />}
            <Chip tone="lapis" className="tabular-nums">{photos.length} {photos.length === 1 ? text('photo', 'صورة') : text('photos', 'صور')}</Chip>
          </>} />
          <div className="grid grid-cols-2 gap-3 min-[640px]:max-[1279px]:grid-cols-3">
            {photos.map((row) => <div key={row.id} className="min-w-0 space-y-1.5">
              <PrivatePhoto path={`/v1/admin/photo-submissions/${row.id}/image`} alt={text(`Photo for ${row.placeNameEn ?? row.placeName}`, `صورة لـ ${row.placeName}`)} />
              <p className="text-meta tabular-nums text-tertiary">{row.width}×{row.height} · {dashboardDateTime(row.createdAt, lang)}</p>
              {rowWaiting(row.status, PHOTOS_DONE)
                ? canWrite && <div className="flex flex-wrap items-center gap-1.5">
                  <KitButton size="sm" variant="primary" data-key={row === firstWaiting ? 'a' : undefined} icon={<Check aria-hidden />} pending={busyId === row.id} onClick={() => approve(row)}>{text('Approve', 'قبول')}</KitButton>
                  <KitButton size="sm" variant="soft" data-key={row === firstWaiting ? 'r' : undefined} icon={<X aria-hidden />} disabled={busyId === row.id} onClick={() => setAction({ title: text('Reject this photo?', 'رفض هذه الصورة؟'), destructive: true, description: text('The owner sees your reason in the portal.', 'يرى صاحب المكان السبب في البوابة.'), fields: [{ name: 'reason', label: text('Reason', 'السبب'), type: 'textarea', required: true }], submit: async (values) => { await review(row, 'reject', { reason: String(values.reason) }); } })}>{text('Reject', 'رفض')}</KitButton>
                </div>
                : <div className="space-y-1.5">
                  <OutcomeChip state={row.status} />
                  <DecidedMeta decidedAt={row.decidedAt} note={row.rejectionReason} />
                </div>}
            </div>)}
          </div>
          <CardMeta><Age createdAt={oldest} /></CardMeta>
        </QueueCard>;
      })}
    </QueueSection>
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

/** Pending photos are private: fetched with the admin session, shown from a local blob URL. */
export function PrivatePhoto({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = React.useState<string | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    let url: string | null = null;
    adminApi.blob(path, controller.signal).then((blob) => { url = URL.createObjectURL(blob); setSrc(url); }).catch(() => undefined);
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [path]);
  return src ? <Image src={src} alt={alt} width={400} height={300} unoptimized className="aspect-[4/3] w-full rounded-md object-cover" /> : <div className="aspect-[4/3] w-full animate-pulse rounded-md bg-muted" aria-hidden="true" />;
}
