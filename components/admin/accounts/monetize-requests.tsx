'use client';

// Monetize requests: a signed-in user asked "Want to monetize with 5argny?". Approving here is the one approval step:
// the team chooses trips, place or both, and the Trip Manager / Place Manager open for that account.
import * as React from 'react';
import { BadgeDollarSign } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Checkbox } from '@/components/hallmark/controls';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Field, TextArea } from '@/components/hallmark/fields';
import { Segmented } from '@/components/hallmark/segmented';
import { accountError, accountsApi, type MonetizeRow, type MonetizeState } from '@/lib/api/accounts';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { dashboardDate } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';

export function MonetizeRequests({ canWrite, onChanged }: { canWrite: boolean; onChanged: () => void }) {
  const { text, lang } = useSubscriberText();
  const [state, setState] = React.useState<MonetizeState>('pending');
  const load = React.useCallback(() => accountsApi.monetize(state), [state]);
  const resource = useSubscriberResource(load);
  const rows = resource.data?.items ?? [];
  return <div className="space-y-4">
    <Segmented<MonetizeState> size="sm" label={text('State', 'الحالة')} value={state} onChange={setState}
      options={[{ value: 'pending', label: text('Waiting', 'مستني') }, { value: 'approved', label: text('Approved', 'موافق') }, { value: 'declined', label: text('Declined', 'مرفوض') }]} />
    {resource.error && <ErrorState message={text('Could not load the requests.', 'مقدرناش نحمّل الطلبات.')} retryLabel={text('Try again', 'جرّب تاني')} onRetry={() => { void resource.refetch(); }} />}
    {resource.loading && !resource.data && !resource.error && <Skeleton lines={4} />}
    {resource.data && !resource.error && rows.length === 0 && <EmptyState icon={<BadgeDollarSign aria-hidden />}
      title={state === 'pending' ? text('Nothing is waiting.', 'مفيش حاجة مستنية.') : text('No request here.', 'مفيش طلب هنا.')}
      body={text('A request appears here when someone taps "Want to monetize with 5argny?".', 'الطلب بيظهر هنا لما حد يدوس "عايز تكسب مع 5argny؟".')} />}
    {rows.length > 0 && <ul className="hm-grp" aria-busy={resource.loading || undefined}>
      {rows.map((row) => <li key={row.id} className="[&+li]:border-t [&+li]:border-line"><Item row={row} lang={lang} canWrite={canWrite} onDone={() => { void resource.refetch(); onChanged(); }} /></li>)}
    </ul>}
  </div>;
}

function Item({ row, lang, canWrite, onDone }: { row: MonetizeRow; lang: 'en' | 'ar'; canWrite: boolean; onDone: () => void }) {
  const { text } = useSubscriberText();
  const [trips, setTrips] = React.useState(true);
  const [place, setPlace] = React.useState(false);
  const [declining, setDeclining] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const run = async (label: string, work: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(label); setError('');
    try { await work(); toast.success(done); onDone(); }
    catch (caught) { setError(accountError(caught, lang)); }
    finally { setBusy(null); }
  };
  return <div className="flex flex-col gap-3 px-3.5 py-3">
    <div className="flex items-center gap-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold"><bdi>{row.name}</bdi></span>
        <span className="hm-meta block truncate"><span dir="ltr">{row.email}</span> · <span dir="ltr" className="tabular-nums">{row.phone}</span></span>
      </span>
      <span className="hm-meta shrink-0">{dashboardDate(row.createdAt, lang)}</span>
      {row.state === 'approved' && <Chip tone="malachite">{text('Approved', 'موافق')}</Chip>}
      {row.state === 'declined' && <Chip tone="carnelian">{text('Declined', 'مرفوض')}</Chip>}
      {row.state === 'pending' && <Chip tone="amber">{text('Waiting', 'مستني')}</Chip>}
    </div>
    {row.state === 'declined' && row.reason && <p className="hm-meta" dir="auto">{text('Reason', 'السبب')}: {row.reason}</p>}
    {row.state === 'approved' && <p className="hm-meta">{[row.canListTrips && text('Trips', 'رحلات'), row.canListPlace && text('Place', 'مكان')].filter(Boolean).join(' + ')}</p>}
    {row.state === 'pending' && canWrite && <div className="flex flex-col gap-3">
      {!declining && <div className="flex flex-wrap items-center gap-4">
        <Checkbox checked={trips} onChange={setTrips} label={text('Trips (Trip Manager)', 'رحلات (مدير الرحلات)')} disabled={!!busy} />
        <Checkbox checked={place} onChange={setPlace} label={text('Place (Place Manager)', 'مكان (مدير المكان)')} disabled={!!busy} />
      </div>}
      {declining && <Field label={text('Reason', 'السبب')} hint={text('The person sees this and can ask again after 30 days.', 'الشخص هيشوفه وممكن يطلب تاني بعد 30 يوم.')}>
        <TextArea rows={2} maxLength={500} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} /></Field>}
      {error && <p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {!declining && <Button variant="primary" disabled={(!trips && !place) || !!busy} pending={busy === 'approve'}
          onClick={() => { void run('approve', () => accountsApi.approveMonetize(row.id, { canListTrips: trips, canListPlace: place }), text('Approved. The managers are open for this account.', 'تمت الموافقة. المديرين اتفتحوا للحساب ده.')); }}>{text('Approve', 'وافق')}</Button>}
        {!declining && <Button variant="danger" disabled={!!busy} onClick={() => setDeclining(true)}>{text('Decline', 'ارفض')}</Button>}
        {declining && <>
          <Button variant="danger" disabled={!reason.trim() || !!busy} pending={busy === 'decline'} onClick={() => { void run('decline', () => accountsApi.declineMonetize(row.id, reason.trim()), text('Declined.', 'اترفض.')); }}>{text('Decline and send the reason', 'ارفض وابعت السبب')}</Button>
          <Button variant="quiet" disabled={!!busy} onClick={() => { setDeclining(false); setReason(''); }}>{text('Cancel', 'إلغاء')}</Button>
        </>}
      </div>
    </div>}
  </div>;
}
