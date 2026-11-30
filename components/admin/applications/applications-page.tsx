'use client';

// Applications: who asked to be a Travel Manager or a Place owner, and what the team decided.
// Hallmark kit only. Every state is designed: first load (skeleton), refresh (old rows stay),
// empty, no match for a filter, request failed (retry), pending action (busy pill).
import * as React from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Input } from '@/components/hallmark/fields';
import { PageHeader } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { applicationsApi, type ApplicationKind, type ApplicationRow, type ApplicationState } from '@/lib/api/applications';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { dashboardDate } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';
import { ApplicationSheet, StateChip } from './application-sheet';
import { useApplicationCounts } from '@/lib/api/hooks/use-application-counts';

type Filter = ApplicationState | 'all';

export function ApplicationsPage({ canWrite }: { canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const [kind, setKind] = React.useState<ApplicationKind>('mp');
  const [filter, setFilter] = React.useState<Filter>('pending');
  const [search, setSearch] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);
  const counts = useApplicationCounts();
  React.useEffect(() => { const timer = window.setTimeout(() => setQuery(search), 300); return () => window.clearTimeout(timer); }, [search]);
  const load = React.useCallback(() => applicationsApi.list(kind, filter === 'all' ? undefined : filter, query), [kind, filter, query]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  const filtered = filter !== 'pending' || query.trim() !== '';
  const changed = () => { void resource.refetch(); counts.refetch(); };

  return <div className="space-y-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <PageHeader title={text('Applications', 'الطلبات')} sub={text('People who asked to list their trips or their place with 5argny.', 'ناس طلبوا يعرضوا رحلاتهم أو مكانهم على خرجني.')} />
    <div className="flex flex-wrap items-center gap-3">
      <Segmented<ApplicationKind> label={text('Kind of application', 'نوع الطلب')} value={kind} onChange={(next) => { setKind(next); setOpenId(null); }}
        options={[
          { value: 'mp', label: <>{text('Travel Managers', 'منظّمو الرحلات')}{counts.data && counts.data.mp > 0 && <span className="ms-1.5 tabular-nums text-tint">{counts.data.mp}</span>}</> },
          { value: 'subs', label: <>{text('Place owners', 'أصحاب الأماكن')}{counts.data && counts.data.subs > 0 && <span className="ms-1.5 tabular-nums text-tint">{counts.data.subs}</span>}</> },
        ]} />
      <Segmented<Filter> size="sm" label={text('State', 'الحالة')} value={filter} onChange={setFilter}
        options={[
          { value: 'pending', label: text('Waiting', 'مستني') }, { value: 'approved', label: text('Approved', 'موافق') },
          { value: 'rejected', label: text('Rejected', 'مرفوض') }, { value: 'suspended', label: text('Suspended', 'موقوف') }, { value: 'all', label: text('All', 'الكل') },
        ]} />
      <div className="relative min-w-48 flex-1 sm:max-w-72">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-tertiary" aria-hidden />
        <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text('Name or email', 'الاسم أو الإيميل')} aria-label={text('Search applications', 'دوّر في الطلبات')} className="ps-9" />
      </div>
    </div>

    {resource.error && <ErrorState message={text('Could not load the applications.', 'مقدرناش نحمّل الطلبات.')} retryLabel={text('Try again', 'جرّب تاني')} onRetry={() => { void resource.refetch(); }} />}
    {resource.loading && !resource.data && !resource.error && <Skeleton lines={5} />}
    {resource.data && !resource.error && rows.length === 0 && (filtered
      ? <EmptyState icon={<ClipboardList aria-hidden />} title={text('No application matches.', 'مفيش طلب مطابق.')} body={text('Change the state or the search to see more.', 'غيّر الحالة أو البحث عشان تشوف أكتر.')}
          action={<Button variant="soft" size="sm" onClick={() => { setFilter('pending'); setSearch(''); }}>{text('Show the waiting ones', 'اعرض المستنيين')}</Button>} />
      : <EmptyState icon={<ClipboardList aria-hidden />} title={text('Nothing is waiting.', 'مفيش حاجة مستنية.')} body={text('A new application appears here as soon as someone sends it.', 'أي طلب جديد هيظهر هنا أول ما حد يبعته.')} />)}
    {rows.length > 0 && <ul className="hm-grp" aria-label={text('Applications', 'الطلبات')} aria-busy={resource.loading || undefined}>
      {rows.map((row) => <li key={row.id} className="[&+li]:border-t [&+li]:border-line"><Item row={row} lang={lang} onOpen={() => setOpenId(row.id)} /></li>)}
    </ul>}
    <ApplicationSheet id={openId} kind={kind} canWrite={canWrite} onClose={() => setOpenId(null)} onChanged={changed} />
  </div>;
}

function Item({ row, lang, onOpen }: { row: ApplicationRow; lang: 'en' | 'ar'; onOpen: () => void }) {
  const { text } = useSubscriberText();
  return <button type="button" onClick={onOpen} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-start transition-colors hover:bg-fill focus-visible:bg-fill">
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold"><bdi>{row.name}</bdi></span>
      <span className="hm-meta block truncate"><span dir="ltr">{row.userEmail ?? '—'}</span>{row.city ? ` · ${row.city}` : ''}<span className="hidden sm:inline">{row.phone ? ' · ' : ''}<span dir="ltr" className="tabular-nums">{row.phone}</span></span></span>
    </span>
    <span className="hm-meta hidden shrink-0 sm:inline">{dashboardDate(row.createdAt, lang)}</span>
    <StateChip state={row.state} />
    <span className="sr-only">{text('Open', 'افتح')}</span>
  </button>;
}
