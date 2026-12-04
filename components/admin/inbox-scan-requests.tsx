'use client';

// The Inbox queue "Scan requests" (rows 9, 15, 17): Trip Managers asking for the customer-QR scan
// switch, and places asking for scan access, with their history; a kind tag (Trip / Place) on each card.
// The Marketplace host page and the place page keep their own switches; this is the team-wide queue.
import * as React from 'react';
import Link from '@/components/lang-link';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Banner } from '@/components/hallmark/feedback';
import { Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { adminApi, AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { placeScanApi, type PlaceScanRow } from '@/lib/api/place-scan';
import { TOURISM_API, type ScanRequestRow } from '@/lib/api/tourism';
import { DateCell } from './date-cell';
import { Age, CardHead, KitActionDialog, QueueCard, QueueSection } from './inbox-cards';
import { useSubscriberText, type ActionSpec } from './subscriber-ui';

type ScanView = 'all' | 'open' | 'granted';

type Entry =
  | { kind: 'trip'; key: string; createdAt: string; trip: ScanRequestRow }
  | { kind: 'place'; key: string; createdAt: string; place: PlaceScanRow };

/** The trip backend answers one state per call, so All reads the three states and merges them. */
async function loadTripRequests(view: ScanView): Promise<ScanRequestRow[]> {
  const read = (state: 'open' | 'granted' | 'dismissed') => adminApi.get<ScanRequestRow[]>(`${TOURISM_API}/scan-requests`, { state });
  const states: ('open' | 'granted' | 'dismissed')[] = view === 'all' ? ['open', 'granted', 'dismissed'] : [view];
  return (await Promise.all(states.map(read))).flat();
}

/** Both kinds, newest first. A place list that fails leaves the trip requests on screen (and the reverse). */
async function loadScanRequests(view: ScanView) {
  const [trips, places] = await Promise.allSettled([
    loadTripRequests(view),
    placeScanApi.list(view === 'all' ? undefined : view === 'open' ? 'requested' : 'granted'),
  ]);
  if (trips.status === 'rejected' && places.status === 'rejected') throw trips.reason;
  const entries: Entry[] = [
    ...(trips.status === 'fulfilled' ? trips.value.map((trip): Entry => ({ kind: 'trip', key: `trip-${trip.id}`, createdAt: trip.createdAt, trip })) : []),
    ...(places.status === 'fulfilled' ? places.value.map((place): Entry => ({ kind: 'place', key: `place-${place.placeId}`, createdAt: place.requestedAt, place })) : []),
  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { entries, failed: trips.status === 'rejected' ? 'trip' as const : places.status === 'rejected' ? 'place' as const : null };
}

const STATE_CHIP: Record<ScanRequestRow['state'], { en: string; ar: string; tone: 'amber' | 'malachite' | 'basalt' }> = {
  open: { en: 'Waiting', ar: 'مستني', tone: 'amber' },
  granted: { en: 'Granted', ar: 'اتفتح', tone: 'malachite' },
  dismissed: { en: 'Dismissed', ar: 'اتقفل', tone: 'basalt' },
};

const PLACE_CHIP: Record<PlaceScanRow['status'], { en: string; ar: string; tone: 'amber' | 'malachite' | 'carnelian' }> = {
  requested: { en: 'Waiting', ar: 'مستني', tone: 'amber' },
  granted: { en: 'Granted', ar: 'اتفتح', tone: 'malachite' },
  revoked: { en: 'Revoked', ar: 'اتقفل', tone: 'carnelian' },
};

export function ScanRequests({ canWrite }: { canWrite: boolean }) {
  const { text, pick } = useSubscriberText();
  const [view, setView] = React.useState<ScanView>('all');
  const load = React.useCallback(() => loadScanRequests(view), [view]);
  const resource = useSubscriberResource(load);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const entries = resource.data?.entries ?? [];
  const grantTrip = async (row: ScanRequestRow) => {
    setBusyKey(`trip-${row.id}`);
    try {
      // The same call as the host page's ScanAccess switch; the backend marks the request granted.
      await adminApi.post(`${TOURISM_API}/agencies/${row.agencyId}/scan-access`, { enabled: true });
      toast.success(text(`QR scan is on for ${row.agencyName}.`, `اتفتح مسح الـQR لـ ${row.agencyName}.`));
      await resource.refetch();
    } catch (caught) {
      toast.error(caught instanceof AdminApiError ? caught.message : text('Could not turn it on. Try again.', 'مقدرناش نفتحه. حاول تاني.'));
    } finally { setBusyKey(null); }
  };
  const decidePlace = async (row: PlaceScanRow, grant: boolean) => {
    const name = pick(row.placeName, row.placeNameEn);
    setBusyKey(`place-${row.placeId}`);
    try {
      await (grant ? placeScanApi.grant(row.placeId) : placeScanApi.revoke(row.placeId));
      toast.success(grant ? text(`Scanning is on for ${name}.`, `اتفتح المسح لـ ${name}.`) : text(`Scanning is off for ${name}.`, `اتقفل المسح لـ ${name}.`));
      await resource.refetch();
    } finally { setBusyKey(null); }
  };
  const revokePlace = (row: PlaceScanRow) => setAction({
    title: text('Turn scanning off for this place?', 'تقفل المسح للمكان ده؟'),
    description: text('The place can no longer scan customer QR codes for its offers or event check-in. You can grant it again any time.', 'المكان مش هيقدر يمسح QR العملاء لعروضه أو لتسجيل حضور الفعاليات. تقدر تفتحه تاني في أي وقت.'),
    destructive: true,
    submit: () => decidePlace(row, false),
  });
  return <>
    <QueueSection title={text('Scan requests', 'طلبات مسح الـQR')} count={entries.length} loading={resource.loading && !resource.data}
      error={resource.error ? text('Could not load this list.', 'تعذر تحميل هذه القائمة.') : null} onRetry={() => { void resource.refetch(); }}
      actions={<Segmented size="sm" label={text('Request state', 'حالة الطلب')} value={view} onChange={setView} options={[
        { value: 'all', label: text('All', 'الكل') },
        { value: 'open', label: text('Waiting', 'مستني') },
        { value: 'granted', label: text('Granted', 'اتفتح') },
      ]} />}
      intro={resource.data?.failed && <Banner tone="warn" action={<Button size="sm" variant="soft" className="bg-content" onClick={() => { void resource.refetch(); }}>{text('Try again', 'حاول تاني')}</Button>}>
        {resource.data.failed === 'place' ? text('Place requests could not load; trip requests are below.', 'طلبات الأماكن ما اتحمّلتش؛ طلبات الرحلات تحت.') : text('Trip requests could not load; place requests are below.', 'طلبات الرحلات ما اتحمّلتش؛ طلبات الأماكن تحت.')}
      </Banner>}
      empty={!entries.length ? {
        title: text('No QR scan requests.', 'مفيش طلبات مسح QR.'),
        body: view === 'open' ? text('Trip Managers and places ask from their app; the request lands here.', 'المنظّمين والأماكن بيطلبوا من الأبلكيشن؛ الطلب بيوصل هنا.') : undefined,
      } : null}>
      {entries.map((entry) => entry.kind === 'trip' ? <TripCard key={entry.key} row={entry.trip} canWrite={canWrite} busy={busyKey === entry.key} onGrant={() => { void grantTrip(entry.trip); }} />
        : <PlaceCard key={entry.key} row={entry.place} canWrite={canWrite} busy={busyKey === entry.key}
          onGrant={() => { void decidePlace(entry.place, true).catch((caught) => toast.error(caught instanceof AdminApiError ? caught.message : text('Could not turn it on. Try again.', 'مقدرناش نفتحه. حاول تاني.'))); }}
          onRevoke={() => revokePlace(entry.place)} />)}
    </QueueSection>
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </>;
}

function KindChip({ kind }: { kind: 'trip' | 'place' }) {
  const { text } = useSubscriberText();
  return kind === 'trip' ? <Chip tone="amethyst">{text('Trip', 'رحلة')}</Chip> : <Chip tone="lapis">{text('Place', 'مكان')}</Chip>;
}

function TripCard({ row, canWrite, busy, onGrant }: { row: ScanRequestRow; canWrite: boolean; busy: boolean; onGrant: () => void }) {
  const { text } = useSubscriberText();
  const chip = STATE_CHIP[row.state];
  return <QueueCard className="space-y-3">
    <CardHead
      name={<Link className="hm-link font-bold" href={`/dashboard/marketplace/hosts/${row.agencyId}`}><bdi>{row.agencyName}</bdi></Link>}
      chips={<>
        <KindChip kind="trip" />
        <Chip tone="neutral"><bdi>{row.city}</bdi></Chip>
        <Chip tone={chip.tone}>{text(chip.en, chip.ar)}</Chip>
      </>}
      actions={canWrite && row.state === 'open' && <Button variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={onGrant}>{text('Turn on QR scan', 'افتح مسح الـQR')}</Button>}
    />
    <div className="hm-grp">
      <Row label={text('Note', 'الملاحظة')}>
        {row.note ? <bdi className="text-body">{row.note}</bdi> : <span className="text-body text-tertiary">{text('No note', 'من غير ملاحظة')}</span>}
      </Row>
      <Row label={text('Asked', 'اتطلب')}><Age createdAt={row.createdAt} /></Row>
      {row.resolvedAt && <Row label={text('Decided', 'اتحسم')}><DateCell value={row.resolvedAt} /></Row>}
    </div>
  </QueueCard>;
}

function PlaceCard({ row, canWrite, busy, onGrant, onRevoke }: { row: PlaceScanRow; canWrite: boolean; busy: boolean; onGrant: () => void; onRevoke: () => void }) {
  const { text, pick } = useSubscriberText();
  const chip = PLACE_CHIP[row.status];
  return <QueueCard className="space-y-3">
    <CardHead
      name={<Link className="hm-link font-bold" href={`/dashboard/places/${row.placeId}?tab=owner`}><bdi>{pick(row.placeName, row.placeNameEn)}</bdi></Link>}
      chips={<>
        <KindChip kind="place" />
        <Chip tone={chip.tone}>{text(chip.en, chip.ar)}</Chip>
      </>}
      actions={canWrite && (row.status === 'granted'
        ? <Button variant="soft" size="sm" pending={busy} disabled={busy} onClick={onRevoke}>{text('Revoke', 'اقفل المسح')}</Button>
        : <Button variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={onGrant}>{text('Grant scanning', 'افتح المسح')}</Button>)}
    />
    <div className="hm-grp">
      <Row label={text('Asked', 'اتطلب')}><Age createdAt={row.requestedAt} /></Row>
      {row.decidedAt && <Row label={text('Decided', 'اتحسم')}><DateCell value={row.decidedAt} /></Row>}
    </div>
  </QueueCard>;
}
