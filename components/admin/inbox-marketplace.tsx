'use client';

// Inbox: the two queues that are answered in the Marketplace. Each waiting item is a kit card whose one
// action names where it goes ("Open in Marketplace"); the work itself stays in the Marketplace.
import * as React from 'react';
import Link from '@/components/lang-link';
import { ArrowUpRight } from 'lucide-react';
import { ButtonLink } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Row } from '@/components/hallmark/list';
import { adminApi } from '@/lib/api/admin-client';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { TOURISM_API, type ListerRow, type TourismReport } from '@/lib/api/tourism';
import { Age, CardHead, CardMeta, QueueCard, QueueSection } from './inbox-cards';
import { useSubscriberText } from './subscriber-ui';

function OpenInMarketplace({ href, name }: { href: string; name: string }) {
  const { text } = useSubscriberText();
  return <ButtonLink href={href} size="sm" variant="soft" data-ro-allow="true" icon={<ArrowUpRight aria-hidden />} aria-label={`${text('Open in Marketplace', 'افتح في السوق')}: ${name}`}>{text('Open in Marketplace', 'افتح في السوق')}</ButtonLink>;
}

export function HostPapers() {
  const { text } = useSubscriberText();
  const load = React.useCallback(() => adminApi.get<ListerRow[]>(`${TOURISM_API}/agencies`), []);
  const resource = useSubscriberResource(load);
  const rows = (resource.data ?? []).filter((row) => row.kycStatus === 'pending').sort((a, b) => (a.kycSubmittedAt ?? a.createdAt).localeCompare(b.kycSubmittedAt ?? b.createdAt));
  const kinds = { agency: text('Agency', 'شركة'), guide: text('Guide', 'مرشد'), individual: text('Organizer', 'منظّم') };
  return <QueueSection title={text('Host papers', 'أوراق المنظّمين')} count={rows.length} loading={resource.loading && !resource.data} error={resource.error ? text('Could not load the host papers.', 'تعذر تحميل أوراق المنظّمين.') : null} onRetry={() => { void resource.refetch(); }}
    empty={!rows.length ? { title: text('No host papers are waiting.', 'لا توجد أوراق منظّمين منتظرة.'), body: text('ID and license papers sent by hosts land here. You check them in the Marketplace.', 'أوراق الهوية والترخيص اللي بيبعتها المنظّمون بتظهر هنا. بتراجعها في السوق.'), action: <OpenInMarketplace href="/dashboard/marketplace?tab=listers" name={text('Listers', 'المنظّمين')} /> } : null}>
    {rows.map((row) => <QueueCard key={row.id} className="space-y-3">
      <CardHead name={<Link className="hm-link font-bold" href={`/dashboard/marketplace/hosts/${row.id}`}>{row.name}</Link>} chips={<Chip tone="lapis">{kinds[row.kind] ?? kinds.individual}</Chip>} actions={<OpenInMarketplace href={`/dashboard/marketplace/hosts/${row.id}`} name={row.name} />} />
      <div className="hm-grp text-body">
        <Row label={text('City', 'المدينة')}>{row.city || '—'}</Row>
        <Row label={text('Phone', 'الهاتف')}><span dir="ltr" className="tabular-nums">{row.phone || '—'}</span></Row>
      </div>
      <CardMeta><Chip tone="amber">{text('Papers waiting', 'أوراق مستنية')}</Chip><Age createdAt={row.kycSubmittedAt ?? row.createdAt} /></CardMeta>
    </QueueCard>)}
  </QueueSection>;
}

export function TripReports() {
  const { text } = useSubscriberText();
  const load = React.useCallback(() => adminApi.get<TourismReport[]>(`${TOURISM_API}/reports`, { status: 'open' }), []);
  const resource = useSubscriberResource(load);
  const rows = [...(resource.data ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return <QueueSection title={text('Trip reports', 'بلاغات الرحلات')} count={rows.length} loading={resource.loading && !resource.data} error={resource.error ? text('Could not load the trip reports.', 'تعذر تحميل بلاغات الرحلات.') : null} onRetry={() => { void resource.refetch(); }}
    empty={!rows.length ? { title: text('No trip reports are waiting.', 'لا توجد بلاغات رحلات منتظرة.'), body: text('When a customer flags a trip, it lands here. You close it in the Marketplace.', 'لما عميل يبلّغ عن رحلة بتظهر هنا. بتقفلها من السوق.'), action: <OpenInMarketplace href="/dashboard/marketplace?tab=reports" name={text('Reports', 'البلاغات')} /> } : null}>
    {rows.map((row) => <QueueCard key={row.id} className="space-y-3">
      <CardHead name={<Link className="hm-link font-bold" href={`/dashboard/marketplace?tab=trips&trip=${row.tripId}`}>{row.tripTitle}</Link>} actions={<OpenInMarketplace href="/dashboard/marketplace?tab=reports" name={row.tripTitle} />} />
      <div className="hm-grp text-body">
        <Row label={text('Reason', 'السبب')}><span dir="auto" className="hm-msg">{row.reason}</span></Row>
        <Row label={text('Lister', 'المنظّم')}><Link className="hm-link" href={`/dashboard/marketplace/hosts/${row.agencyId}`}>{row.agencyName}</Link></Row>
        <Row label={text('Reported by', 'بلّغ عنها')}>{row.customerName}</Row>
      </div>
      <CardMeta><Age createdAt={row.createdAt} /></CardMeta>
    </QueueCard>)}
  </QueueSection>;
}
