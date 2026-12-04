'use client';

// W67 row 19: Accounts > one person > "Give a coupon". One sheet, kit only: scope (one place / one trip /
// any place), value (percent with a required EGP cap, or fixed EGP), valid from/until (Cairo wall time,
// English AM/PM inputs like the Events tab), uses (once or N), titles EN+AR, optional messages EN+AR.
// Each backend 400 code shows under its own field (lib/api/coupons couponError). 5argny pays.
import * as React from 'react';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Banner } from '@/components/hallmark/feedback';
import { Field, Input, TextArea } from '@/components/hallmark/fields';
import { Picker } from '@/components/hallmark/picker';
import { Segmented } from '@/components/hallmark/segmented';
import { Sheet } from '@/components/hallmark/sheet';
import { adminApi } from '@/lib/api/admin-client';
import { couponError, couponsApi, type CouponField, type CouponScope, type CouponValueKind } from '@/lib/api/coupons';
import { TOURISM_API, type TourismTrip } from '@/lib/api/tourism';
import { searchPickerPlaces } from '@/lib/place-picker-search';
import { cairoIso, cairoLocal } from '@/lib/cairo-time';
import { useSubscriberText } from '../subscriber-ui';

type PlaceChoice = { id: string; name: string; nameEn: string | null };

interface Form {
  scope: CouponScope; place: PlaceChoice | null; tripId: string;
  kind: CouponValueKind; value: string; cap: string;
  from: string; until: string; uses: 'once' | 'many'; usesCount: string;
  titleEn: string; titleAr: string; messageEn: string; messageAr: string;
}

const blank = (): Form => {
  const now = Date.now();
  return {
    scope: 'place', place: null, tripId: '', kind: 'percent', value: '', cap: '',
    from: cairoLocal(new Date(now).toISOString()), until: cairoLocal(new Date(now + 7 * 86_400_000).toISOString()),
    uses: 'once', usesCount: '2', titleEn: '', titleAr: '', messageEn: '', messageAr: '',
  };
};

const whole = (raw: string) => /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : NaN;

export function GiveCouponSheet({ userId, personName, open, onClose, onGiven }: { userId: string; personName: string; open: boolean; onClose: () => void; onGiven?: () => void }) {
  const { text } = useSubscriberText();
  const [form, setForm] = React.useState<Form>(blank);
  const [errors, setErrors] = React.useState<Partial<Record<CouponField, string>>>({});
  const [busy, setBusy] = React.useState(false);
  const sending = React.useRef(false);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => ({ ...current, [key]: value }));
  const [wasOpen, setWasOpen] = React.useState(open);
  if (wasOpen !== open) { setWasOpen(open); if (open) { setForm(blank()); setErrors({}); } }

  /** Only the empty-field checks run here; every rule (ranges, dates, cap) is the backend's. */
  const check = () => {
    const found: Partial<Record<CouponField, string>> = {};
    if (form.scope === 'place' && !form.place) found.scope = text('Choose the place.', 'اختار المكان.');
    if (form.scope === 'trip' && !form.tripId) found.scope = text('Choose the trip.', 'اختار الرحلة.');
    if (!form.value.trim()) found.value = text('Type the value.', 'اكتب القيمة.');
    if (form.kind === 'percent' && !form.cap.trim()) found.cap = text('A percent coupon needs a cap in EGP.', 'كوبون النسبة محتاج حد أقصى بالجنيه.');
    if (!form.from || !form.until) found.dates = text('Set both times.', 'حدّد الوقتين.');
    if (!form.titleEn.trim() || !form.titleAr.trim()) found.title = text('Both titles are needed.', 'العنوانين مطلوبين.');
    return found;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending.current) return;
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) { focusFirstError(); return; }
    sending.current = true; setBusy(true);
    try {
      const coupon = await couponsApi.give(userId, {
        scopeType: form.scope,
        placeId: form.scope === 'place' ? form.place?.id ?? null : null,
        tripId: form.scope === 'trip' ? form.tripId || null : null,
        valueKind: form.kind,
        value: whole(form.value),
        capEgp: form.kind === 'percent' ? whole(form.cap) : null,
        validFrom: cairoIso(form.from),
        validUntil: cairoIso(form.until),
        usesTotal: form.uses === 'once' ? 1 : whole(form.usesCount),
        titleEn: form.titleEn.trim(),
        titleAr: form.titleAr.trim(),
        ...(form.messageEn.trim() ? { messageEn: form.messageEn.trim() } : {}),
        ...(form.messageAr.trim() ? { messageAr: form.messageAr.trim() } : {}),
      });
      toast.success(text(`Coupon “${coupon.titleEn}” given to ${personName}.`, `اتدّى كوبون «${coupon.titleAr}» لـ ${personName}.`));
      onGiven?.();
      onClose();
    } catch (caught) {
      const refusal = couponError(caught);
      setErrors({ [refusal.field]: text(refusal.en, refusal.ar) });
      focusFirstError();
    } finally { sending.current = false; setBusy(false); }
  };

  const count = Object.keys(errors).length;
  return <Sheet open={open} onOpenChange={(next) => { if (!next && !busy) onClose(); }} width="lg"
    title={text('Give a coupon', 'إدّي كوبون')}
    description={text(`For ${personName}. 5argny pays the discount; they get a notification right away.`, `لـ ${personName}. خرجني بيدفع الخصم؛ هيوصله إشعار على طول.`)}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</Button>
      <Button type="submit" form="give-coupon-form" variant="primary" pending={busy}>{busy ? text('Giving…', 'بيتدّى…') : text('Give the coupon', 'إدّي الكوبون')}</Button>
    </>}>
    <form id="give-coupon-form" noValidate onSubmit={submit} className="space-y-5">
      {count > 0 && <Banner tone="error" live>{count === 1 ? text('One thing to fix before giving it.', 'حاجة واحدة محتاجة تتصلّح قبل ما تدّيه.') : text(`${count} things to fix before giving it.`, `${count} حاجات محتاجة تتصلّح قبل ما تدّيه.`)}{errors.form ? ` ${errors.form}` : ''}</Banner>}
      <fieldset disabled={busy} className="space-y-5">
        <Field label={text('Where it works', 'يشتغل فين')} error={errors.scope} required>
          <div className="space-y-2" data-field="scope">
            <Segmented size="sm" label={text('Where it works', 'يشتغل فين')} value={form.scope} onChange={(value) => { set('scope', value); setErrors((current) => ({ ...current, scope: undefined })); }} options={[
              { value: 'place', label: text('One place', 'مكان واحد') },
              { value: 'trip', label: text('One trip', 'رحلة واحدة') },
              { value: 'any_place', label: text('Any place', 'أي مكان') },
            ]} />
            {form.scope === 'place' && <PlaceFind value={form.place} onChange={(place) => set('place', place)} />}
            {form.scope === 'trip' && <TripFind value={form.tripId} onChange={(id) => set('tripId', id)} />}
            {form.scope === 'any_place' && <p className="hm-meta">{text('Any place with a Place Manager on 5argny can scan it.', 'أي مكان عنده مدير مكان على خرجني يقدر يمسحه.')}</p>}
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-[auto_1fr_1fr] sm:items-start">
          <Field label={text('Value', 'القيمة')} required>
            <Segmented size="sm" label={text('Value kind', 'نوع القيمة')} value={form.kind} onChange={(value) => set('kind', value)} options={[
              { value: 'percent', label: text('Percent', 'نسبة') },
              { value: 'egp', label: text('Fixed EGP', 'مبلغ ثابت') },
            ]} />
          </Field>
          <Field label={form.kind === 'percent' ? text('Percent (1-100)', 'النسبة (1-100)') : text('Amount (EGP)', 'المبلغ (جنيه)')} error={errors.value} required htmlFor="coupon-value">
            <Input id="coupon-value" data-field="value" inputMode="numeric" dir="ltr" className="w-[12ch]" value={form.value} aria-invalid={Boolean(errors.value)} onChange={(event) => set('value', event.target.value)} placeholder={form.kind === 'percent' ? '20' : '150'} />
          </Field>
          {form.kind === 'percent' && <Field label={text('Cap (EGP)', 'الحد الأقصى (جنيه)')} hint={text('The most 5argny pays on one bill.', 'أقصى مبلغ خرجني يدفعه في الفاتورة.')} error={errors.cap} required htmlFor="coupon-cap">
            <Input id="coupon-cap" data-field="cap" inputMode="numeric" dir="ltr" className="w-[12ch]" value={form.cap} aria-invalid={Boolean(errors.cap)} onChange={(event) => set('cap', event.target.value)} placeholder="200" />
          </Field>}
        </div>

        <Field label={text('Valid (Cairo time)', 'صالح (بتوقيت القاهرة)')} error={errors.dates} required>
          <div className="flex flex-wrap items-center gap-2" data-field="dates">
            <label className="flex items-center gap-2"><span className="hm-meta">{text('From', 'من')}</span>
              <Input type="datetime-local" lang="en-US" dir="ltr" className="w-[15.5rem]" value={form.from} aria-invalid={Boolean(errors.dates)} onChange={(event) => set('from', event.target.value)} aria-label={text('Valid from', 'صالح من')} /></label>
            <label className="flex items-center gap-2"><span className="hm-meta">{text('Until', 'لحد')}</span>
              <Input type="datetime-local" lang="en-US" dir="ltr" className="w-[15.5rem]" value={form.until} aria-invalid={Boolean(errors.dates)} onChange={(event) => set('until', event.target.value)} aria-label={text('Valid until', 'صالح لحد')} /></label>
          </div>
        </Field>

        <Field label={text('Uses', 'عدد المرات')} error={errors.uses} required>
          <div className="flex flex-wrap items-center gap-2" data-field="uses">
            <Segmented size="sm" label={text('Uses', 'عدد المرات')} value={form.uses} onChange={(value) => set('uses', value)} options={[
              { value: 'once', label: text('Once', 'مرة واحدة') },
              { value: 'many', label: text('Several times', 'كذا مرة') },
            ]} />
            {form.uses === 'many' && <Input inputMode="numeric" dir="ltr" className="w-[8ch]" value={form.usesCount} aria-label={text('How many uses (1-100)', 'كام مرة (1-100)')} aria-invalid={Boolean(errors.uses)} onChange={(event) => set('usesCount', event.target.value)} />}
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2" data-field="title">
          <Field label={text('Title (English)', 'العنوان (إنجليزي)')} error={errors.title} required htmlFor="coupon-title-en">
            <Input id="coupon-title-en" dir="ltr" maxLength={120} value={form.titleEn} aria-invalid={Boolean(errors.title)} onChange={(event) => set('titleEn', event.target.value)} placeholder="Dinner on us" />
          </Field>
          <Field label={text('Title (Arabic)', 'العنوان (عربي)')} error={errors.title} required htmlFor="coupon-title-ar">
            <Input id="coupon-title-ar" dir="rtl" maxLength={120} value={form.titleAr} aria-invalid={Boolean(errors.title)} onChange={(event) => set('titleAr', event.target.value)} placeholder="العشا علينا" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2" data-field="message">
          <Field label={text('Message (English)', 'الرسالة (إنجليزي)')} error={errors.message} optional htmlFor="coupon-message-en">
            <TextArea id="coupon-message-en" dir="ltr" rows={2} maxLength={500} value={form.messageEn} onChange={(event) => set('messageEn', event.target.value)} />
          </Field>
          <Field label={text('Message (Arabic)', 'الرسالة (عربي)')} error={errors.message} optional htmlFor="coupon-message-ar">
            <TextArea id="coupon-message-ar" dir="rtl" rows={2} maxLength={500} value={form.messageAr} onChange={(event) => set('messageAr', event.target.value)} />
          </Field>
        </div>
      </fieldset>
    </form>
  </Sheet>;
}

/** The first field with an error scrolls into view (vimpeccable §0b, Validation). */
function focusFirstError() {
  requestAnimationFrame(() => document.querySelector('#give-coupon-form [aria-invalid="true"], #give-coupon-form [role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
}

/** The dashboard's place search (searchPickerPlaces, the same server search as the place pickers), on the kit. */
function PlaceFind({ value, onChange }: { value: PlaceChoice | null; onChange: (place: PlaceChoice | null) => void }) {
  const { text, pick } = useSubscriberText();
  const [query, setQuery] = React.useState('');
  // One answer per search term: a term with no answer yet is "searching", so nothing stale shows.
  const [found, setFound] = React.useState<{ key: string; rows: PlaceChoice[]; failed: boolean } | null>(null);
  const [retry, setRetry] = React.useState(0);
  const term = query.trim();
  const key = `${term}#${retry}`;
  const answer = term.length >= 2 && found?.key === key ? found : null;
  const rows = answer?.rows ?? [];
  const state: 'idle' | 'loading' | 'error' = term.length < 2 ? 'idle' : !answer ? 'loading' : answer.failed ? 'error' : 'idle';
  React.useEffect(() => {
    if (term.length < 2) return;
    let live = true;
    const timer = window.setTimeout(() => {
      searchPickerPlaces({ search: term, limit: 8, skip: 0 })
        .then((result) => { if (live) setFound({ key, rows: result.items.map((place) => ({ id: place.id, name: place.name, nameEn: place.nameEn ?? null })), failed: false }); })
        .catch(() => { if (live) setFound({ key, rows: [], failed: true }); });
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [term, key]);
  if (value) return <div className="flex flex-wrap items-center gap-2">
    <Chip tone="lapis"><bdi>{pick(value.name, value.nameEn)}</bdi></Chip>
    <Button size="sm" variant="soft" icon={<X aria-hidden />} onClick={() => onChange(null)}>{text('Change', 'غيّر')}</Button>
  </div>;
  return <div className="space-y-2">
    <div className="relative w-full sm:max-w-80">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-tertiary" aria-hidden />
      <Input type="search" className="ps-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text('Type the place name', 'اكتب اسم المكان')} aria-label={text('Find the place', 'دوّر على المكان')} />
    </div>
    {state === 'error' && <Banner tone="error" action={<Button size="sm" variant="soft" className="bg-content" onClick={() => setRetry(retry + 1)}>{text('Try again', 'حاول تاني')}</Button>}>{text('Could not search places.', 'مقدرناش ندوّر في الأماكن.')}</Banner>}
    {state === 'loading' && <p className="hm-meta" role="status">{text('Searching…', 'بيدوّر…')}</p>}
    {state === 'idle' && answer && !rows.length && <p className="hm-meta">{text('No place matches. Try the name in Arabic or English.', 'مفيش مكان مطابق. جرّب الاسم بالعربي أو بالإنجليزي.')}</p>}
    {rows.length > 0 && <ul className="hm-grp max-h-56 overflow-y-auto" aria-label={text('Places', 'الأماكن')}>
      {rows.map((place) => <li key={place.id} className="flex min-h-[2.375rem] items-center gap-3 px-3 py-1 [&+li]:border-t [&+li]:border-line">
        <bdi className="min-w-0 flex-1 truncate text-body">{pick(place.name, place.nameEn)}</bdi>
        <Button size="sm" variant="soft" onClick={() => onChange(place)}>{text('Choose', 'اختار')}</Button>
      </li>)}
    </ul>}
  </div>;
}

/** Trips from the team's trip list (GET /admin/tourism/trips) in the kit Picker, searchable. */
function TripFind({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { text, pick } = useSubscriberText();
  const [trips, setTrips] = React.useState<TourismTrip[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    adminApi.get<TourismTrip[]>(`${TOURISM_API}/trips`).then((rows) => { if (live) setTrips(Array.isArray(rows) ? rows.filter((trip) => trip.status !== 'cancelled') : []); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [retry]);
  if (failed) return <Banner tone="error" action={<Button size="sm" variant="soft" className="bg-content" onClick={() => { setFailed(false); setRetry(retry + 1); }}>{text('Try again', 'حاول تاني')}</Button>}>{text('Could not load the trips.', 'مقدرناش نحمّل الرحلات.')}</Banner>;
  if (!trips) return <p className="hm-meta" role="status">{text('Loading the trips…', 'بيحمّل الرحلات…')}</p>;
  if (!trips.length) return <p className="hm-meta">{text('No trips yet.', 'مفيش رحلات لسه.')}</p>;
  return <Picker prefix={text('Trip', 'الرحلة')} label={text('Choose the trip', 'اختار الرحلة')} searchable value={value || null} onChange={onChange}
    searchPlaceholder={text('Trip or organizer', 'الرحلة أو المنظّم')}
    options={trips.map((trip) => ({ value: trip.id, label: pick(trip.title, trip.titleEn), hint: trip.agency?.name }))} />;
}
