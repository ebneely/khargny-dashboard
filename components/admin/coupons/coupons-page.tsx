'use client';

// W67 row 19: Money > Coupons. Two views on one page: Coupons (state + person filters; person, scope,
// value, uses left, valid until, Revoke) and Redemptions (the money record: when, where, manager, coupon,
// person, bill, amount, who pays). Kit only. States: skeleton, refresh keeps rows, empty, filtered empty
// with "Clear the filters", error with Try again, busy pills.
import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, Ticket, X } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Input } from '@/components/hallmark/fields';
import { PageHeader, Table, Td } from '@/components/hallmark/list';
import { Picker } from '@/components/hallmark/picker';
import { Segmented } from '@/components/hallmark/segmented';
import { accountsApi } from '@/lib/api/accounts';
import { couponsApi, type Coupon, type CouponRedemption, type CouponState } from '@/lib/api/coupons';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { useRouter } from '@/lib/dash-router';
import { dashboardDateTime } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';
import { CouponStateChip, CouponValue, couponScopeText, RevokeCouponSheet } from './coupon-bits';

const PAGE = 50;
type View = 'coupons' | 'redemptions';

export function CouponsPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<Skeleton lines={6} />}><CouponsContent canWrite={canWrite} /></React.Suspense>;
}

function CouponsContent({ canWrite }: { canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const params = useSearchParams();
  const router = useRouter();
  const view: View = params.get('view') === 'redemptions' ? 'redemptions' : 'coupons';
  return <div className="min-w-0 space-y-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <PageHeader title={text('Coupons', 'الكوبونات')} sub={text('Coupons the team gave, and every time one was used. 5argny pays the discount.', 'الكوبونات اللي الفريق إدّاها، وكل مرة واحد منها اتستخدم. خرجني بيدفع الخصم.')}
      actions={<Segmented size="sm" label={text('Coupons view', 'عرض الكوبونات')} value={view} onChange={(next) => router.replace(`/dashboard/money/coupons${next === 'redemptions' ? '?view=redemptions' : ''}`)} options={[
        { value: 'coupons', label: text('Coupons', 'الكوبونات') },
        { value: 'redemptions', label: text('Redemptions', 'الاستخدامات') },
      ]} />} />
    {view === 'coupons' ? <CouponList canWrite={canWrite} /> : <Redemptions />}
  </div>;
}

/* ---------- Coupons ---------- */

type Person = { id: string; name: string };

function CouponList({ canWrite }: { canWrite: boolean }) {
  const { text, lang, pick } = useSubscriberText();
  const [status, setStatus] = React.useState<CouponState | 'all'>('all');
  const [person, setPerson] = React.useState<Person | null>(null);
  const [pages, setPages] = React.useState(1);
  const [revoking, setRevoking] = React.useState<Coupon | null>(null);
  const load = React.useCallback(() => couponsApi.list({ status: status === 'all' ? undefined : status, userId: person?.id, skip: 0, limit: Math.min(100, PAGE * pages) }), [status, person, pages]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  const total = resource.data?.total ?? 0;
  const names = usePeopleNames(rows.map((row) => row.userId), person);
  const filtered = status !== 'all' || Boolean(person);
  const clear = () => { setStatus('all'); setPerson(null); setPages(1); };
  return <section className="space-y-3" aria-label={text('Coupons', 'الكوبونات')}>
    <div className="flex flex-wrap items-center gap-2">
      <Picker prefix={text('State', 'الحالة')} label={text('Coupon state', 'حالة الكوبون')} value={status} onChange={(value) => { setStatus(value as CouponState | 'all'); setPages(1); }} options={[
        { value: 'all', label: text('All', 'الكل') },
        { value: 'active', label: text('Active', 'شغّال') },
        { value: 'used', label: text('Used', 'اتستخدم') },
        { value: 'expired', label: text('Expired', 'خلص') },
        { value: 'revoked', label: text('Revoked', 'اتلغى') },
      ]} />
      <PersonFilter value={person} onChange={(next) => { setPerson(next); setPages(1); }} />
      {total > 0 && <Chip tone="neutral" className="tabular-nums">{text(`${total} coupons`, `${total} كوبون`)}</Chip>}
    </div>
    {resource.error ? <ErrorState message={text('Could not load the coupons.', 'مقدرناش نحمّل الكوبونات.')} retryLabel={text('Try again', 'حاول تاني')} onRetry={() => { void resource.refetch(); }} />
      : resource.loading && !resource.data ? <Skeleton lines={6} />
      : !rows.length ? (filtered
        ? <EmptyState icon={<Ticket aria-hidden />} title={text('No coupon matches these filters.', 'مفيش كوبون مطابق للفلاتر دي.')} action={<Button size="sm" variant="soft" onClick={clear}>{text('Clear the filters', 'امسح الفلاتر')}</Button>} />
        : <EmptyState icon={<Ticket aria-hidden />} title={text('No coupons yet.', 'مفيش كوبونات لسه.')} body={text('Open a person in Accounts and press “Give a coupon”.', 'افتح شخص من الحسابات ودوس «إدّي كوبون».')} />)
      : <>
        <div aria-busy={resource.loading || undefined}>
          <Table head={[text('Person', 'الشخص'), text('Coupon', 'الكوبون'), text('Where', 'فين'), text('Value', 'القيمة'), text('Uses left', 'فاضل كام مرة'), text('Valid until', 'صالح لحد'), '']}>
            {rows.map((coupon) => <tr key={coupon.id}>
              <Td><bdi className="font-medium">{names[coupon.userId] ?? '—'}</bdi></Td>
              <Td><span className="flex flex-wrap items-center gap-2"><CouponStateChip state={coupon.state} /><span dir="auto" className="max-w-[16rem] truncate" title={lang === 'ar' ? coupon.titleAr : coupon.titleEn}>{lang === 'ar' ? coupon.titleAr : coupon.titleEn}</span></span></Td>
              <Td><bdi>{couponScopeText(coupon, text, pick)}</bdi></Td>
              <Td><CouponValue coupon={coupon} /></Td>
              <Td><span className="tabular-nums">{coupon.usesLeft} / {coupon.usesTotal}</span></Td>
              <Td><span className="whitespace-nowrap">{dashboardDateTime(coupon.validUntil, lang)}</span></Td>
              <Td className="text-end">{canWrite && coupon.state !== 'revoked' && coupon.state !== 'used' && <Button size="sm" variant="soft" onClick={() => setRevoking(coupon)}>{text('Revoke', 'ألغي')}</Button>}</Td>
            </tr>)}
          </Table>
        </div>
        {rows.length < total && pages * PAGE < 100 && <Button size="sm" variant="soft" onClick={() => setPages(pages + 1)}>{text('Show more', 'اعرض أكتر')}</Button>}
      </>}
    <RevokeCouponSheet coupon={revoking} onClose={() => setRevoking(null)} onRevoked={() => { void resource.refetch(); }} />
  </section>;
}

/**
 * The coupon list names the person by id only; their names come from the Accounts read, once per id
 * (cached for the page's life). A missing name shows "—" rather than an id.
 */
const nameCache = new Map<string, Promise<string | null>>();
function usePeopleNames(ids: string[], chosen: Person | null) {
  const [names, setNames] = React.useState<Record<string, string>>({});
  const key = [...new Set(ids)].sort().join(',');
  React.useEffect(() => {
    let live = true;
    const unique = key ? key.split(',') : [];
    for (const id of unique) {
      if (!nameCache.has(id)) nameCache.set(id, accountsApi.get(id).then((account) => account.name).catch(() => null));
      void nameCache.get(id)!.then((name) => { if (live && name) setNames((current) => current[id] === name ? current : { ...current, [id]: name }); });
    }
    return () => { live = false; };
  }, [key]);
  return chosen ? { ...names, [chosen.id]: chosen.name } : names;
}

/** Person filter: type a name, email or phone (the Accounts search), choose one; the chip clears it. */
function PersonFilter({ value, onChange }: { value: Person | null; onChange: (person: Person | null) => void }) {
  const { text } = useSubscriberText();
  const [query, setQuery] = React.useState('');
  const [found, setFound] = React.useState<{ term: string; rows: Person[] }>({ term: '', rows: [] });
  const term = query.trim();
  const rows = term.length >= 2 && found.term === term ? found.rows : [];
  React.useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const timer = window.setTimeout(() => {
      accountsApi.list(term).then((result) => { if (live) setFound({ term, rows: result.items.slice(0, 6).map((row) => ({ id: row.id, name: row.name })) }); }).catch(() => { if (live) setFound({ term, rows: [] }); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [term]);
  if (value) return <span className="inline-flex items-center gap-1">
    <Chip tone="lapis">{text('Person', 'الشخص')} · <bdi>{value.name}</bdi></Chip>
    <Button size="sm" variant="quiet" iconOnly label={text('Clear the person', 'امسح الشخص')} icon={<X aria-hidden />} onClick={() => onChange(null)} />
  </span>;
  return <div className="relative">
    <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-tertiary" aria-hidden />
    <Input type="search" className="w-56 ps-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text('Person', 'الشخص')} aria-label={text('Filter by person', 'فلتر بالشخص')} />
    {rows.length > 0 && <ul className="hm-grp absolute start-0 top-full z-20 mt-1 w-72 shadow-lg" aria-label={text('People', 'الناس')}>
      {rows.map((row) => <li key={row.id} className="[&+li]:border-t [&+li]:border-line">
        <button type="button" className="flex min-h-[2.375rem] w-full items-center px-3 text-start text-body hover:bg-fill focus-visible:bg-fill" onClick={() => { onChange(row); setQuery(''); }}><bdi className="truncate">{row.name}</bdi></button>
      </li>)}
    </ul>}
  </div>;
}

/* ---------- Redemptions ---------- */

function Redemptions() {
  const { text, lang } = useSubscriberText();
  const [pages, setPages] = React.useState(1);
  const load = React.useCallback(() => couponsApi.redemptions(0, Math.min(100, PAGE * pages)), [pages]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  const total = resource.data?.total ?? 0;
  return <section className="space-y-3" aria-label={text('Redemptions', 'الاستخدامات')}>
    {total > 0 && <Chip tone="neutral" className="tabular-nums">{text(`${total} redemptions`, `${total} استخدام`)}</Chip>}
    {resource.error ? <ErrorState message={text('Could not load the redemptions.', 'مقدرناش نحمّل الاستخدامات.')} retryLabel={text('Try again', 'حاول تاني')} onRetry={() => { void resource.refetch(); }} />
      : resource.loading && !resource.data ? <Skeleton lines={6} />
      : !rows.length ? <EmptyState icon={<Ticket aria-hidden />} title={text('No coupon was used yet.', 'لسه محدش استخدم كوبون.')} body={text('When a Place or Trip Manager scans one, it shows here with the bill and what 5argny pays.', 'أول ما مدير مكان أو رحلة يمسح كوبون، هيظهر هنا بالفاتورة واللي خرجني هيدفعه.')} />
      : <>
        <Table head={[text('Time', 'الوقت'), text('Place or trip', 'المكان أو الرحلة'), text('Manager', 'المدير'), text('Coupon', 'الكوبون'), text('Person', 'الشخص'), text('Bill', 'الفاتورة'), text('Amount', 'المبلغ'), text('Who pays', 'مين يدفع')]}>
          {rows.map((row) => <RedemptionRow key={row.id} row={row} lang={lang} />)}
        </Table>
        {rows.length < total && pages * PAGE < 100 && <Button size="sm" variant="soft" onClick={() => setPages(pages + 1)}>{text('Show more', 'اعرض أكتر')}</Button>}
      </>}
  </section>;
}

function RedemptionRow({ row, lang }: { row: CouponRedemption; lang: 'en' | 'ar' }) {
  const { text } = useSubscriberText();
  const egp = (n: number | null) => n === null ? '—' : text(`${n.toLocaleString('en-US')} EGP`, `${n.toLocaleString('en-US')} جنيه`);
  const where = row.tripId ? row.tripTitle : row.placeName;
  return <tr>
    <Td><span className="whitespace-nowrap">{dashboardDateTime(row.createdAt, lang)}</span></Td>
    <Td><span className="flex flex-wrap items-center gap-2"><Chip tone={row.tripId ? 'amethyst' : 'lapis'}>{row.tripId ? text('Trip', 'رحلة') : text('Place', 'مكان')}</Chip><bdi>{where ?? '—'}</bdi></span></Td>
    <Td><span className="hm-meta">{row.tripId ? text('Trip Manager', 'مدير الرحلة') : text('Place Manager', 'مدير المكان')}</span></Td>
    <Td><span dir="auto">{(lang === 'ar' ? row.couponTitleAr : row.couponTitleEn) ?? '—'}</span></Td>
    <Td><bdi>{row.userName ?? '—'}</bdi></Td>
    <Td><span className="tabular-nums">{egp(row.billEgp)}</span></Td>
    <Td><span className="font-semibold tabular-nums">{egp(row.amountEgp)}</span></Td>
    <Td>{row.paidBy === '5argny' ? <Chip tone="faience">{text('5argny pays', 'خرجني بيدفع')}</Chip> : <Chip tone="neutral">{row.paidBy}</Chip>}</Td>
  </tr>;
}
