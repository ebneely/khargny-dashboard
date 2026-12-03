'use client';

// The Inbox queue "Scan requests" (rows 9, 17): Trip Managers asking for the customer-QR scan
// switch, with their history. The Marketplace host page keeps its own waiting list; this is the
// team-wide queue where the request is answered.
import * as React from 'react';
import Link from '@/components/lang-link';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { adminApi, AdminApiError } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { TOURISM_API, type ScanRequestRow } from '@/lib/api/tourism';
import { DateCell } from './date-cell';
import { Age, CardHead, QueueCard, QueueSection } from './inbox-cards';
import { useSubscriberText } from './subscriber-ui';

type ScanView = 'all' | 'open' | 'granted';

/** The backend answers one state per call, so All reads the three states and merges them, newest first. */
async function loadScanRequests(view: ScanView): Promise<ScanRequestRow[]> {
  const read = (state: 'open' | 'granted' | 'dismissed') => adminApi.get<ScanRequestRow[]>(`${TOURISM_API}/scan-requests`, { state });
  const states: ('open' | 'granted' | 'dismissed')[] = view === 'all' ? ['open', 'granted', 'dismissed'] : [view];
  const lists = await Promise.all(states.map(read));
  return lists.flat().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

const STATE_CHIP: Record<ScanRequestRow['state'], { en: string; ar: string; tone: 'amber' | 'malachite' | 'basalt' }> = {
  open: { en: 'Waiting', ar: 'مستني', tone: 'amber' },
  granted: { en: 'Granted', ar: 'اتفتح', tone: 'malachite' },
  dismissed: { en: 'Dismissed', ar: 'اتقفل', tone: 'basalt' },
};

export function ScanRequests({ canWrite }: { canWrite: boolean }) {
  const { text } = useSubscriberText();
  const [view, setView] = React.useState<ScanView>('all');
  const load = React.useCallback(() => loadScanRequests(view), [view]);
  const resource = useSubscriberResource(load);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const rows = resource.data ?? [];
  const grant = async (row: ScanRequestRow) => {
    setBusyId(row.id);
    try {
      // The same call as the host page's ScanAccess switch; the backend marks the request granted.
      await adminApi.post(`${TOURISM_API}/agencies/${row.agencyId}/scan-access`, { enabled: true });
      toast.success(text(`QR scan is on for ${row.agencyName}.`, `اتفتح مسح الـQR لـ ${row.agencyName}.`));
      await resource.refetch();
    } catch (caught) {
      toast.error(caught instanceof AdminApiError ? caught.message : text('Could not turn it on. Try again.', 'مقدرناش نفتحه. حاول تاني.'));
    } finally { setBusyId(null); }
  };
  return <QueueSection title={text('Scan requests', 'طلبات مسح الـQR')} count={rows.length} loading={resource.loading && !resource.data}
    error={resource.error ? text('Could not load this list.', 'تعذر تحميل هذه القائمة.') : null} onRetry={() => { void resource.refetch(); }}
    actions={<Segmented size="sm" label={text('Request state', 'حالة الطلب')} value={view} onChange={setView} options={[
      { value: 'all', label: text('All', 'الكل') },
      { value: 'open', label: text('Waiting', 'مستني') },
      { value: 'granted', label: text('Granted', 'اتفتح') },
    ]} />}
    empty={!rows.length ? {
      title: text('No QR scan requests.', 'مفيش طلبات مسح QR.'),
      body: view === 'open' ? text('Trip Managers ask from their app; the request lands here.', 'المنظّمين بيطلبوا من الأبلكيشن؛ الطلب بيوصل هنا.') : undefined,
    } : null}>
    {rows.map((row) => {
      const busy = busyId === row.id;
      const chip = STATE_CHIP[row.state];
      return <QueueCard key={row.id} className="space-y-3">
        <CardHead
          name={<Link className="hm-link font-bold" href={`/dashboard/marketplace/hosts/${row.agencyId}`}><bdi>{row.agencyName}</bdi></Link>}
          chips={<>
            <Chip tone="neutral"><bdi>{row.city}</bdi></Chip>
            <Chip tone={chip.tone}>{text(chip.en, chip.ar)}</Chip>
          </>}
          actions={canWrite && row.state === 'open' && <Button variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => { void grant(row); }}>{text('Turn on QR scan', 'افتح مسح الـQR')}</Button>}
        />
        <div className="hm-grp">
          <Row label={text('Note', 'الملاحظة')}>
            {row.note ? <bdi className="text-body">{row.note}</bdi> : <span className="text-body text-tertiary">{text('No note', 'من غير ملاحظة')}</span>}
          </Row>
          <Row label={text('Asked', 'اتطلب')}><Age createdAt={row.createdAt} /></Row>
          {row.resolvedAt && <Row label={text('Decided', 'اتحسم')}><DateCell value={row.resolvedAt} /></Row>}
        </div>
      </QueueCard>;
    })}
  </QueueSection>;
}
