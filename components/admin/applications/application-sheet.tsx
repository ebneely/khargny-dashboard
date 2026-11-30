'use client';

// One application, opened beside the list: who applied, what the team negotiated, the decision,
// and the trail of every change. Built only from the Hallmark kit.
import * as React from 'react';
import { toast } from 'sonner';
import { Check, Pause, Play, X } from 'lucide-react';
import Link from '@/components/lang-link';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Field, Input, Select, TextArea } from '@/components/hallmark/fields';
import { Group, Row } from '@/components/hallmark/list';
import { Sheet } from '@/components/hallmark/sheet';
import { applicationError, applicationsApi, type ApplicationDetail, type ApplicationKind, type ApplicationState, type ApplicationVerb, type Negotiation, type PlanId } from '@/lib/api/applications';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { dashboardDateTime } from '@/lib/dashboard-date';
import { useSubscriberText } from '../subscriber-ui';
import { PlaceChooser } from './place-chooser';

export function StateChip({ state }: { state: ApplicationState }) {
  const { text } = useSubscriberText();
  const words: Record<ApplicationState, [string, string, 'amber' | 'malachite' | 'carnelian' | 'neutral']> = {
    pending: ['Waiting', 'مستني', 'amber'],
    approved: ['Approved', 'موافق عليه', 'malachite'],
    rejected: ['Rejected', 'مرفوض', 'carnelian'],
    suspended: ['Suspended', 'موقوف', 'neutral'],
  };
  const [en, ar, tone] = words[state];
  return <Chip tone={tone}>{text(en, ar)}</Chip>;
}

const ACTIONS: Record<ApplicationVerb, { en: string; ar: string; done: [string, string] }> = {
  approve: { en: 'Approve', ar: 'وافق', done: ['Approved.', 'تمت الموافقة.'] },
  reject: { en: 'Reject', ar: 'ارفض', done: ['Rejected.', 'اترفض الطلب.'] },
  suspend: { en: 'Suspend', ar: 'أوقف', done: ['Suspended. It takes effect on the next request.', 'اتوقف. بيسري من أول طلب جاي.'] },
  reactivate: { en: 'Reactivate', ar: 'رجّع', done: ['Reactivated.', 'اترجع.'] },
};

export function ApplicationSheet({ id, kind, canWrite, onClose, onChanged }: { id: string | null; kind: ApplicationKind; canWrite: boolean; onClose: () => void; onChanged: () => void }) {
  const { text } = useSubscriberText();
  const load = React.useCallback(() => id ? applicationsApi.get(id) : Promise.resolve(null), [id]);
  const resource = useSubscriberResource(load);
  const application = resource.data;
  return <Sheet open={!!id} onOpenChange={(open) => { if (!open) onClose(); }} kind="side" title={application?.name ?? text('Application', 'الطلب')}
    description={application ? (kind === 'mp' ? text('Travel Manager', 'منظّم رحلات') : text('Place owner', 'صاحب مكان')) : undefined}>
    {id && resource.loading && !application && <Skeleton lines={5} />}
    {id && resource.error && !application && <ErrorState onRetry={() => { void resource.refetch(); }} message={applicationError(resource.error, 'en') === applicationError(null, 'en') ? text('Could not load this application.', 'مقدرناش نحمّل الطلب ده.') : applicationError(resource.error, 'en')} retryLabel={text('Try again', 'جرّب تاني')} />}
    {application && <Body key={application.id} application={application} canWrite={canWrite} refetch={async () => { await resource.refetch(); onChanged(); }} />}
  </Sheet>;
}

function Body({ application, canWrite, refetch }: { application: ApplicationDetail; canWrite: boolean; refetch: () => Promise<void> }) {
  const { text, lang } = useSubscriberText();
  const mp = application.kind === 'mp';
  const [discount, setDiscount] = React.useState(application.discountPercent == null ? '' : String(application.discountPercent));
  const [planId, setPlanId] = React.useState<string>(application.planId ?? 'none');
  const [months, setMonths] = React.useState(String(application.planMonths ?? 1));
  const [placeId, setPlaceId] = React.useState<string | null>(application.placeId ?? null);
  const [priceNote, setPriceNote] = React.useState(application.priceNote ?? '');
  const [notes, setNotes] = React.useState(application.negotiationNotes ?? '');
  const [rejecting, setRejecting] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState('');
  const decided = application.state === 'approved' || application.state === 'suspended';
  const discountNumber = discount.trim() === '' ? null : Number(discount);
  const discountBad = mp && discountNumber !== null && (!Number.isInteger(discountNumber) || discountNumber < 0 || discountNumber > 100);
  const dirty = mp
    ? discountNumber !== (application.discountPercent ?? null) || notes !== (application.negotiationNotes ?? '')
    : (planId === 'none' ? null : planId) !== (application.planId ?? null) || months !== String(application.planMonths ?? 1) || placeId !== (application.placeId ?? null) || priceNote !== (application.priceNote ?? '') || notes !== (application.negotiationNotes ?? '');

  const run = async (label: string, work: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(label); setError('');
    try { await work(); toast.success(done); await refetch(); setRejecting(false); setReason(''); }
    catch (caught) { setError(applicationError(caught, lang)); }
    finally { setBusy(null); }
  };
  const save = () => {
    const body: Negotiation = mp
      ? { discountPercent: discountNumber, notes }
      : { planId: planId === 'none' ? null : planId as PlanId, planMonths: Number(months), placeId, priceNote, notes };
    return run('save', () => applicationsApi.negotiate(application.id, body), text('Saved.', 'اتحفظ.'));
  };
  const act = (verb: ApplicationVerb, why?: string) => run(verb, () => applicationsApi.act(application.id, verb, why), text(...ACTIONS[verb].done));
  const word = (verb: ApplicationVerb) => text(ACTIONS[verb].en, ACTIONS[verb].ar);

  return <div className="flex flex-col gap-5 pb-2">
    <div className="flex flex-wrap items-center gap-2"><StateChip state={application.state} />
      {application.rejectionReason && <span className="hm-meta" dir="auto">{text('Reason', 'السبب')}: {application.rejectionReason}</span>}</div>

    <Group title={text('Who applied', 'مين قدّم')}>
      <Row label={text('Name', 'الاسم')}><span dir="auto">{application.name}</span></Row>
      <Row label={text('Phone', 'الهاتف')}><span dir="ltr" className="tabular-nums">{application.phone || '—'}</span></Row>
      <Row label={text('City', 'المدينة')}><span dir="auto">{application.city || '—'}</span></Row>
      <Row label={text('5argny user', 'مستخدم خرجني')}><span dir="ltr">{application.userEmail ?? '—'}</span></Row>
      {!mp && <Row label={text('Address', 'العنوان')}><span dir="auto">{application.address || '—'}</span></Row>}
      {!mp && <Row label={text('Category', 'النوع')}><span dir="auto">{application.category || '—'}</span></Row>}
      {!mp && application.googleMapsUrl && <Row label={text('Map', 'الخريطة')}><a className="hm-link break-all" dir="ltr" href={application.googleMapsUrl} target="_blank" rel="noreferrer">{application.googleMapsUrl}</a></Row>}
      {!mp && application.notes && <Row label={text('Notes', 'ملاحظات')}><span dir="auto" className="hm-msg">{application.notes}</span></Row>}
      <Row label={text('Sent', 'اتبعت')}>{dashboardDateTime(application.createdAt, lang)}</Row>
      {mp && <Row label={text('Profile', 'الصفحة')}><Link className="hm-link" href={`/dashboard/marketplace/hosts/${application.id}`}>{text('Open the lister page', 'افتح صفحة المنظّم')}</Link></Row>}
      {!mp && application.subscriberId && <Row label={text('Owner', 'المالك')}><Link className="hm-link" href={`/dashboard/money/owners/${application.subscriberId}`}>{text('Open the subscriber', 'افتح المشترك')}</Link></Row>}
    </Group>

    <section className="flex flex-col gap-3" aria-label={text('What you agreed', 'اللي اتفقتوا عليه')}>
      <h3 className="px-3 text-[0.75rem] font-semibold text-hm-secondary">{text('What you agreed', 'اللي اتفقتوا عليه')}</h3>
      {mp ? <Field label={text('5argny discount (%)', 'خصم خرجني (%)')} hint={text('0 to 100. Leave empty for no discount.', 'من 0 لـ 100. سيبه فاضي لو مفيش خصم.')} error={discountBad ? text('Use a whole number from 0 to 100.', 'اكتب رقم صحيح من 0 لـ 100.') : undefined} htmlFor="neg-discount">
          <Input id="neg-discount" type="number" inputMode="numeric" min={0} max={100} value={discount} disabled={!canWrite || !!busy} onChange={(event) => setDiscount(event.target.value)} className="w-28" />
        </Field>
        : <>
          <div className="flex flex-wrap gap-3">
            <Field label={text('Plan', 'الباقة')} className="min-w-40" htmlFor="neg-plan">
              <Select id="neg-plan" value={planId} onChange={setPlanId} disabled={!canWrite || !!busy || decided} ariaLabel={text('Plan', 'الباقة')} options={[{ value: 'none', label: text('No plan yet', 'من غير باقة') }, { value: 'owner', label: text('Owner', 'Owner') }, { value: 'owner_plus', label: text('Owner Plus', 'Owner Plus') }]} />
            </Field>
            <Field label={text('Months', 'الشهور')} className="min-w-28" htmlFor="neg-months">
              <Select id="neg-months" value={months} onChange={setMonths} disabled={!canWrite || !!busy || decided || planId === 'none'} ariaLabel={text('Months', 'الشهور')} options={['1', '2', '3', '6'].map((value) => ({ value, label: value }))} />
            </Field>
          </div>
          <Field label={text('Place', 'المكان')} hint={planId !== 'none' && !placeId ? text('A plan needs the place it is for.', 'الباقة محتاجة المكان اللي ليه.') : text('Optional until a plan is chosen.', 'اختياري لحد ما تختار باقة.')}>
            <PlaceChooser value={placeId} onChange={setPlaceId} disabled={!canWrite || !!busy || decided} />
          </Field>
          <Field label={text('Price note', 'ملاحظة السعر')} optional htmlFor="neg-price"><Input id="neg-price" value={priceNote} maxLength={500} disabled={!canWrite || !!busy || decided} onChange={(event) => setPriceNote(event.target.value)} /></Field>
        </>}
      <Field label={text('Notes for the team', 'ملاحظات للفريق')} optional htmlFor="neg-notes"><TextArea id="neg-notes" rows={3} maxLength={2000} value={notes} disabled={!canWrite || !!busy} onChange={(event) => setNotes(event.target.value)} /></Field>
      {canWrite && <div className="flex flex-wrap items-center gap-2">
        <Button variant="soft" size="sm" disabled={!dirty || discountBad || (!mp && decided && false)} pending={busy === 'save'} onClick={() => { void save(); }}>{text('Save what you agreed', 'احفظ الاتفاق')}</Button>
        {dirty && <span className="hm-meta" role="status">{text('Unsaved changes', 'فيه تعديلات مش محفوظة')}</span>}
      </div>}
    </section>

    {error && <p role="alert" className="rounded-2xl bg-carnelian-b px-4 py-2 font-medium text-carnelian">{error}</p>}

    {canWrite ? <section className="flex flex-col gap-3" aria-label={text('Decision', 'القرار')}>
      {rejecting && <Field label={text('Reason', 'السبب')} hint={text('The applicant sees this.', 'مقدّم الطلب هيشوفه.')} htmlFor="reject-reason"><TextArea id="reject-reason" rows={3} maxLength={500} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} /></Field>}
      <div className="flex flex-wrap items-center gap-2">
        {(application.state === 'pending' || application.state === 'rejected') && !rejecting && <Button variant="primary" icon={<Check aria-hidden />} disabled={dirty || discountBad || !!busy} pending={busy === 'approve'} onClick={() => { void act('approve'); }}>{word('approve')}</Button>}
        {application.state === 'pending' && !rejecting && <Button variant="danger" icon={<X aria-hidden />} disabled={!!busy} onClick={() => setRejecting(true)}>{word('reject')}</Button>}
        {rejecting && <>
          <Button variant="danger" disabled={!reason.trim() || !!busy} pending={busy === 'reject'} onClick={() => { void act('reject', reason.trim()); }}>{text('Reject and send the reason', 'ارفض وابعت السبب')}</Button>
          <Button variant="quiet" disabled={!!busy} onClick={() => { setRejecting(false); setReason(''); }}>{text('Cancel', 'إلغاء')}</Button>
        </>}
        {application.state === 'approved' && <Button variant="danger" icon={<Pause aria-hidden />} disabled={!!busy} pending={busy === 'suspend'} onClick={() => { void act('suspend'); }}>{word('suspend')}</Button>}
        {application.state === 'suspended' && <Button variant="primary" icon={<Play aria-hidden />} disabled={!!busy} pending={busy === 'reactivate'} onClick={() => { void act('reactivate'); }}>{word('reactivate')}</Button>}
      </div>
      {dirty && <p className="hm-meta">{text('Save what you agreed before you approve.', 'احفظ الاتفاق قبل ما توافق.')}</p>}
    </section> : <p className="hm-meta">{text('You can read applications but not change them.', 'تقدر تقرأ الطلبات من غير ما تعدّل.')}</p>}

    <Group title={text('History', 'السجل')}>
      {application.audit.length === 0 ? <Row><span className="hm-meta">{text('Nothing yet.', 'لسه مفيش حاجة.')}</span></Row>
        : application.audit.map((entry) => <Row key={entry.id} label={dashboardDateTime(entry.createdAt, lang)}><span className="font-medium">{auditWord(entry.action, lang)}</span>{auditDetail(entry) && <span className="hm-meta ms-2" dir="auto">{auditDetail(entry)}</span>}</Row>)}
    </Group>
  </div>;
}

const AUDIT_WORDS: Record<string, [string, string]> = {
  approve: ['Approved', 'موافقة'], reject: ['Rejected', 'رفض'], suspend: ['Suspended', 'إيقاف'], reactivate: ['Reactivated', 'إرجاع'],
  negotiate: ['Agreement saved', 'حفظ الاتفاق'], update: ['Details edited', 'تعديل البيانات'], delete: ['Removed', 'حذف'],
  link_user: ['Linked a user', 'ربط مستخدم'], unlink_user: ['Unlinked the user', 'فك ربط المستخدم'], self_link: ['Linked by the owner', 'الربط بواسطة المالك'],
};
function auditWord(action: string, lang: 'en' | 'ar') { return (AUDIT_WORDS[action] ?? [action, action])[lang === 'ar' ? 1 : 0]; }
function auditDetail(entry: { after: Record<string, unknown> | null }) {
  const reason = entry.after?.reason;
  return typeof reason === 'string' && reason ? reason : '';
}
