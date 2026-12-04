'use client';

// W67 row 15, on the place's own page (Owner tab): the "Scanning" row (state + Grant / Revoke) and the
// place's live offers with "Switch off". Kit only; every write is confirmed or busy-guarded.
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Group, Row } from '@/components/hallmark/list';
import { AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { placeScanApi, type PlaceOffer, type PlaceScanAccess } from '@/lib/api/place-scan';
import { eventWhen } from '@/lib/cairo-time';
import { dashboardDateTime } from '@/lib/dashboard-date';
import { KitActionDialog } from './inbox-cards';
import { useSubscriberText, type ActionSpec } from './subscriber-ui';

const ACCESS: Record<PlaceScanAccess['status'], { en: string; ar: string; tone: 'basalt' | 'amber' | 'malachite' | 'carnelian' }> = {
  locked: { en: 'Locked', ar: 'مقفول', tone: 'basalt' },
  requested: { en: 'Asked, waiting', ar: 'طالب، مستني', tone: 'amber' },
  granted: { en: 'On', ar: 'شغّال', tone: 'malachite' },
  revoked: { en: 'Revoked', ar: 'اتقفل', tone: 'carnelian' },
};

export function PlaceScanCard({ placeId, slug, canWrite }: { placeId: string; slug: string; canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const loadAccess = React.useCallback(() => placeScanApi.forPlace(placeId), [placeId]);
  const access = useSubscriberResource(loadAccess);
  const loadOffers = React.useCallback(() => slug ? placeScanApi.offers(slug) : Promise.resolve([] as PlaceOffer[]), [slug]);
  const offers = useSubscriberResource(loadOffers);
  const [busy, setBusy] = React.useState(false);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const failure = (caught: unknown) => caught instanceof AdminApiError && caught.status === 403 ? text('Your role can read this but not change it.', 'صلاحيتك بتقرا بس، مش بتغيّر.') : text('Could not save. Try again.', 'مقدرناش نحفظ. حاول تاني.');
  const grant = async () => {
    if (busy) return;
    setBusy(true);
    try { await placeScanApi.grant(placeId); toast.success(text('Scanning is on for this place.', 'اتفتح المسح للمكان ده.')); await access.refetch(); }
    catch (caught) { toast.error(failure(caught)); }
    finally { setBusy(false); }
  };
  const revoke = () => setAction({
    title: text('Turn scanning off for this place?', 'تقفل المسح للمكان ده؟'),
    description: text('The place can no longer scan customer QR codes for its offers or event check-in. You can grant it again any time.', 'المكان مش هيقدر يمسح QR العملاء لعروضه أو لتسجيل حضور الفعاليات. تقدر تفتحه تاني في أي وقت.'),
    destructive: true,
    submit: async () => {
      setBusy(true);
      try { await placeScanApi.revoke(placeId); toast.success(text('Scanning is off for this place.', 'اتقفل المسح للمكان ده.')); await access.refetch(); }
      catch (caught) { throw new Error(failure(caught)); }
      finally { setBusy(false); }
    },
  });
  const switchOff = (offer: PlaceOffer) => setAction({
    title: text('Switch this offer off?', 'تقفل العرض ده؟'),
    description: `${lang === 'ar' ? offer.titleAr : offer.titleEn} · ${text('Customers stop seeing it at once. The place can make a new one.', 'العملاء هيبطلوا يشوفوه على طول. المكان يقدر يعمل عرض جديد.')}`,
    destructive: true,
    submit: async () => {
      try { await placeScanApi.offerOff(offer.id); toast.success(text('The offer is off.', 'العرض اتقفل.')); await offers.refetch(); }
      catch (caught) { throw new Error(failure(caught)); }
    },
  });
  const state = access.data?.status;
  return <div className="mb-6 grid gap-5 lg:grid-cols-2" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <Group title={text('Customer QR scanning', 'مسح QR العملاء')}>
      {access.loading && !access.data ? <Row><Skeleton lines={1} /></Row>
        : access.error ? <Row><ErrorState message={text('Could not load the scanning state.', 'مقدرناش نحمّل حالة المسح.')} retryLabel={text('Try again', 'حاول تاني')} onRetry={() => { void access.refetch(); }} /></Row>
        : state && <>
          <Row label={text('Scanning', 'المسح')}>
            <span className="flex flex-wrap items-center justify-between gap-2">
              <Chip tone={ACCESS[state].tone}>{text(ACCESS[state].en, ACCESS[state].ar)}</Chip>
              {canWrite && (state === 'granted'
                ? <Button size="sm" variant="soft" pending={busy} disabled={busy} onClick={revoke}>{text('Revoke', 'اقفل المسح')}</Button>
                : <Button size="sm" variant="primary" pending={busy} disabled={busy} onClick={() => { void grant(); }}>{text('Grant', 'افتح المسح')}</Button>)}
            </span>
          </Row>
          {access.data?.requestedAt && <Row label={text('Asked', 'اتطلب')}>{dashboardDateTime(access.data.requestedAt, lang)}</Row>}
          {access.data?.decidedAt && <Row label={text('Decided', 'اتحسم')}>{dashboardDateTime(access.data.decidedAt, lang)}</Row>}
          {state === 'locked' && <Row><span className="hm-meta">{text('The place has not asked yet. Granting opens scanning in its portal.', 'المكان لسه ما طلبش. لما تفتحه، المسح هيظهر في البوابة بتاعته.')}</span></Row>}
        </>}
    </Group>
    <Group title={text('Live offers', 'العروض الشغّالة')}>
      {offers.loading && !offers.data ? <Row><Skeleton lines={2} /></Row>
        : offers.error ? <Row><ErrorState message={text('Could not load the offers.', 'مقدرناش نحمّل العروض.')} retryLabel={text('Try again', 'حاول تاني')} onRetry={() => { void offers.refetch(); }} /></Row>
        : !(offers.data ?? []).length ? <Row><span className="hm-meta">{text('No live offers. The place adds them from its portal once scanning is on; only a public place shows them.', 'مفيش عروض شغّالة. المكان بيضيفها من البوابة لما المسح يتفتح؛ وبتظهر بس لو المكان منشور.')}</span></Row>
        : (offers.data ?? []).map((offer) => <Row key={offer.id} label={<span className="tabular-nums font-semibold text-label">{offer.kind === 'percent' ? `${offer.value}%` : text(`${offer.value.toLocaleString('en-US')} EGP`, `${offer.value.toLocaleString('en-US')} جنيه`)}</span>}>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0">
              <span className="block truncate font-medium" dir="auto">{lang === 'ar' ? offer.titleAr : offer.titleEn}</span>
              <span className="hm-meta block">{eventWhen(offer.startsAt, offer.endsAt, lang)}</span>
            </span>
            {canWrite && <Button size="sm" variant="soft" onClick={() => switchOff(offer)}>{text('Switch off', 'اقفل العرض')}</Button>}
          </span>
        </Row>)}
    </Group>
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </div>;
}
