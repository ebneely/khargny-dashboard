'use client';

// A place's Events tab: the team adds, edits and cancels the place's events (PLACES-DIRECTION section 14).
import * as React from 'react';
import { ImageOff, Pencil, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Banner, EmptyState, ErrorState } from '@/components/hallmark/feedback';
import { Switch } from '@/components/hallmark/controls';
import { Field, Input, TextArea } from '@/components/hallmark/fields';
import { Group, Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { Sheet } from '@/components/hallmark/sheet';
import { AdminApiError } from '@/lib/api/admin-client';
import { cancelPlaceEvent, createPlaceEvent, loadPlaceEvents, updatePlaceEvent, type EventBody, type EventScope, type PlaceEvent } from '@/lib/api/events';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { usePlaceMedia } from '@/lib/api/hooks/use-place-media';
import { cairoIso, cairoLocal, eventWhen } from '@/lib/cairo-time';
import { KitActionDialog, SkeletonCards } from './inbox-cards';
import { useSubscriberText, type ActionSpec } from './subscriber-ui';

type Text = (en: string, ar: string) => string;

/** "150.00" -> "150 EGP"; null is free. The Inbox card uses it too. */
export function priceLabel(price: string | null, text: Text) {
  return price === null ? text('Free', 'مجاني') : `${price.replace(/\.00$/, '')} ${text('EGP', 'جنيه')}`;
}

export function PlaceEventsTab({ placeId, canWrite }: { placeId: string; canWrite: boolean }) {
  const { text, pick, lang } = useSubscriberText();
  const [scope, setScope] = React.useState<EventScope>('upcoming');
  const load = React.useCallback(() => loadPlaceEvents(placeId, scope), [placeId, scope]);
  const resource = useSubscriberResource(load);
  const [editing, setEditing] = React.useState<PlaceEvent | 'new' | null>(null);
  const [action, setAction] = React.useState<ActionSpec | null>(null);
  const name = (event: PlaceEvent) => pick(event.titleAr, event.titleEn) || event.titleAr;
  const cancel = (event: PlaceEvent) => setAction({
    title: text('Cancel this event?', 'إلغاء هذه الفعالية؟'),
    description: text('It stays in the Cancelled list.', 'هتفضل في قائمة الملغاة.'),
    destructive: true,
    submit: async () => { await cancelPlaceEvent(placeId, event.id); toast.success(text(`Cancelled “${name(event)}”.`, `اتلغت “${name(event)}”.`)); await resource.refetch(); },
  });
  const events = resource.data ?? [];
  const add = canWrite ? <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setEditing('new')}>{text('Add event', 'إضافة فعالية')}</Button> : null;
  const emptyTitle = scope === 'upcoming' ? text('No upcoming events. Add one, or the owner can add from their portal.', 'مفيش فعاليات جاية. أضف واحدة، أو المالك يضيف من بوابته.')
    : scope === 'past' ? text('No past events yet.', 'مفيش فعاليات سابقة لسه.') : text('No cancelled events.', 'مفيش فعاليات ملغاة.');
  return <section aria-label={text('Events', 'الفعاليات')} className="hallmark space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Segmented<EventScope> label={text('Events', 'الفعاليات')} value={scope} onChange={setScope} options={[
        { value: 'upcoming', label: text('Upcoming', 'القادمة') }, { value: 'past', label: text('Past', 'السابقة') }, { value: 'cancelled', label: text('Cancelled', 'الملغاة') },
      ]} />
      {add}
    </div>
    {resource.loading ? <SkeletonCards cards={3} />
      : resource.error ? <ErrorState retryLabel={text('Try again', 'حاول تاني')} message={text('Could not load the events.', 'تعذر تحميل الفعاليات.')} onRetry={() => { void resource.refetch(); }} />
      : !events.length ? <EmptyState title={emptyTitle} />
      : <div className="grid grid-cols-1 items-start gap-3 min-[1280px]:grid-cols-2">{events.map((event) => <EventCard key={event.id} event={event} lang={lang} text={text} actions={canWrite && scope === 'upcoming'} onEdit={() => setEditing(event)} onCancel={() => cancel(event)} />)}</div>}
    {editing && <EventSheet key={editing === 'new' ? 'new' : editing.id} placeId={placeId} event={editing === 'new' ? null : editing} name={name}
      onClose={() => setEditing(null)} onSaved={() => resource.refetch()} />}
    <KitActionDialog action={action} onClose={() => setAction(null)} />
  </section>;
}

function EventCard({ event, lang, text, actions, onEdit, onCancel }: { event: PlaceEvent; lang: 'ar' | 'en'; text: Text; actions: boolean; onEdit: () => void; onCancel: () => void }) {
  return <Group>
    <Row>
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed cover URL from the API */}
        {event.imageUrl && <img src={event.imageUrl} alt="" className="size-14 shrink-0 rounded-xl bg-fill object-cover" />}
        <div className="min-w-0 flex-1">
          <p className="text-body font-bold text-label"><bdi>{event.titleAr}</bdi></p>
          {event.titleEn && <p className="text-meta text-hm-secondary"><bdi>{event.titleEn}</bdi></p>}
        </div>
      </div>
    </Row>
    <Row label={text('When', 'امتى')}><span className="text-body tabular-nums">{eventWhen(event.startsAt, event.endsAt, lang)}</span></Row>
    <Row>
      <div className="flex flex-wrap items-center gap-1.5">
        <Chip tone={event.price === null ? 'malachite' : 'neutral'} className="tabular-nums">{priceLabel(event.price, text)}</Chip>
        <Chip tone="faience">{event.createdByKind === 'owner' ? text('Added by the owner', 'أضافها المالك') : text('Added by 5argny', 'أضافتها خرجني')}</Chip>
        {event.status === 'pending' && <Chip tone="amber">{text('Waiting for review', 'مستنية المراجعة')}</Chip>}
        {event.status === 'rejected' && <Chip tone="carnelian">{text('Rejected', 'مرفوضة')}{event.rejectReason ? `: ${event.rejectReason}` : ''}</Chip>}
      </div>
    </Row>
    {actions && <Row><div className="flex flex-wrap items-center gap-2">
      <Button variant="soft" size="sm" icon={<Pencil aria-hidden />} onClick={onEdit}>{text('Edit', 'تعديل')}</Button>
      <Button variant="soft" size="sm" icon={<X aria-hidden />} onClick={onCancel}>{text('Cancel event', 'إلغاء الفعالية')}</Button>
    </div></Row>}
  </Group>;
}

const PRICE = /^\d{1,7}(\.\d{1,2})?$/;
const coverBox = 'size-16 shrink-0 rounded-xl bg-fill shadow-[0_0_0_1px_var(--line)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';
const coverOn = 'shadow-[0_0_0_2px_var(--tint)]';

function EventSheet({ placeId, event, name, onClose, onSaved }: { placeId: string; event: PlaceEvent | null; name: (event: PlaceEvent) => string; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const { text } = useSubscriberText();
  const media = usePlaceMedia(placeId);
  const [form, setForm] = React.useState(() => ({
    titleAr: event?.titleAr ?? '', titleEn: event?.titleEn ?? '', description: event?.description ?? '',
    start: event ? cairoLocal(event.startsAt) : '', end: event ? cairoLocal(event.endsAt) : '',
    free: event ? event.price === null : true, price: event?.price ?? '', bookingUrl: event?.bookingUrl ?? '', bookingPhone: event?.bookingPhone ?? '', imageId: event?.imageId ?? '',
  }));
  const [busy, setBusy] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [server, setServer] = React.useState('');
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));
  const validate = () => {
    const found: Record<string, string> = {};
    if (!form.titleAr.trim()) found.titleAr = text('Enter the Arabic title.', 'اكتب العنوان بالعربي.');
    if (!form.titleEn.trim()) found.titleEn = text('Required', 'مطلوب');
    if (!form.description.trim()) found.description = text('Required', 'مطلوب');
    if (!form.start) found.start = text('Choose the start.', 'اختار البداية.');
    if (!form.end) found.end = text('Choose the end.', 'اختار النهاية.');
    else if (form.start && form.end <= form.start) found.end = text('The end must be after the start.', 'النهاية لازم تكون بعد البداية.');
    if (form.bookingUrl.trim() && !form.bookingUrl.trim().startsWith('https://')) found.bookingUrl = text('The link must start with https://', 'الرابط لازم يبدأ بـ https://');
    if (!form.free && !PRICE.test(form.price.trim())) found.price = text('Enter the price in EGP, like 150 or 150.50.', 'اكتب السعر بالجنيه، زي 150 أو 150.50.');
    return found;
  };
  const save = async (submitEvent: React.FormEvent) => {
    submitEvent.preventDefault();
    if (busy) return;
    const found = validate();
    setErrors(found); setServer('');
    if (Object.keys(found).length) return;
    const body: EventBody = {
      // Both titles and the description are mandatory now (row 7): trimmed, never null.
      titleAr: form.titleAr.trim(), titleEn: form.titleEn.trim(), description: form.description.trim(),
      startsAt: cairoIso(form.start), endsAt: cairoIso(form.end), imageId: form.imageId || null,
      price: form.free ? null : Number(form.price.trim()).toFixed(2), bookingUrl: form.bookingUrl.trim() || null, bookingPhone: form.bookingPhone.trim() || null,
    };
    setBusy(true);
    try {
      const saved = event ? await updatePlaceEvent(placeId, event.id, body) : await createPlaceEvent(placeId, body);
      const title = name({ ...(event ?? {}), ...body, ...(saved ?? {}) } as PlaceEvent);
      toast.success(event ? text(`Saved “${title}”.`, `اتحفظت “${title}”.`) : text(`Added “${title}”.`, `اتضافت “${title}”.`));
      onClose();
      await onSaved();
    } catch (caught) {
      // The server's own sentence (limit reached, start in the past, bad link or phone) is shown as it is.
      setServer(caught instanceof AdminApiError && caught.message ? caught.message : text('Could not save. Check your connection and try again.', 'تعذر الحفظ. تأكد من الاتصال وحاول تاني.'));
    } finally { setBusy(false); }
  };
  return <Sheet open onOpenChange={(open) => { if (!open && !busy) onClose(); }} width="lg"
    title={event ? text('Edit event', 'تعديل الفعالية') : text('Add event', 'إضافة فعالية')}
    footer={<>
      {server && <Banner tone="error" live className="w-full">{server}</Banner>}
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</Button>
      <Button type="submit" form="place-event-form" variant="primary" pending={busy}>{busy ? text('Saving…', 'جارٍ الحفظ…') : text('Save', 'حفظ')}</Button>
    </>}>
    <form id="place-event-form" onSubmit={save} noValidate>
      <fieldset disabled={busy} className="space-y-4">
        <Field label={text('Title (Arabic)', 'العنوان (عربي)')} required error={errors.titleAr} htmlFor="ev-title-ar"><Input id="ev-title-ar" maxLength={120} value={form.titleAr} onChange={(e) => set('titleAr', e.target.value)} /></Field>
        <Field label={text('Title (English)', 'العنوان (إنجليزي)')} required error={errors.titleEn} htmlFor="ev-title-en"><Input id="ev-title-en" maxLength={120} value={form.titleEn} onChange={(e) => set('titleEn', e.target.value)} /></Field>
        <Field label={text('Description', 'الوصف')} required error={errors.description} htmlFor="ev-desc"><TextArea id="ev-desc" rows={3} maxLength={1000} value={form.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={text('Starts', 'يبدأ')} required error={errors.start} htmlFor="ev-start"><Input id="ev-start" type="datetime-local" dir="ltr" value={form.start} onChange={(e) => set('start', e.target.value)} /></Field>
          <Field label={text('Ends', 'ينتهي')} required error={errors.end} htmlFor="ev-end"><Input id="ev-end" type="datetime-local" dir="ltr" value={form.end} onChange={(e) => set('end', e.target.value)} /></Field>
        </div>
        <p className="hm-meta">{text('Times are Cairo time.', 'المواعيد بتوقيت القاهرة.')}</p>
        <Field label={text('Price (EGP)', 'السعر (جنيه)')} error={errors.price} htmlFor="ev-price">
          <Switch checked={form.free} onChange={(v) => set('free', v)} label={text('Free', 'مجاني')} />
          {!form.free && <Input id="ev-price" inputMode="decimal" dir="ltr" placeholder="150.00" value={form.price} onChange={(e) => set('price', e.target.value)} />}
        </Field>
        <Field label={text('Booking link', 'رابط الحجز')} optional error={errors.bookingUrl} htmlFor="ev-url"><Input id="ev-url" type="url" dir="ltr" placeholder="https://" value={form.bookingUrl} onChange={(e) => set('bookingUrl', e.target.value)} /></Field>
        <Field label={text('Booking phone', 'تليفون الحجز')} optional htmlFor="ev-phone"><Input id="ev-phone" type="tel" dir="ltr" value={form.bookingPhone} onChange={(e) => set('bookingPhone', e.target.value)} /></Field>
        <Field label={text('Cover', 'الغلاف')} optional>
          <div role="radiogroup" aria-label={text('Cover', 'الغلاف')} className="flex flex-wrap gap-2">
            <button type="button" role="radio" aria-checked={!form.imageId} onClick={() => set('imageId', '')} className={`${coverBox} grid place-items-center gap-1 text-meta text-hm-secondary ${!form.imageId ? coverOn : ''}`}><ImageOff aria-hidden className="size-4" />{text('No cover', 'بدون غلاف')}</button>
            {media.images.map((image) => <button key={image.id} type="button" role="radio" aria-checked={form.imageId === image.id} aria-label={image.altText || text('Photo', 'صورة')} onClick={() => set('imageId', image.id)} className={`${coverBox} overflow-hidden p-0 ${form.imageId === image.id ? coverOn : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the place's own photo thumbnail */}
              <img src={image.urls?.thumb ?? image.url} alt="" className="size-full object-cover" /></button>)}
          </div>
          {media.loading && <p className="hm-meta">{text('Loading the place photos…', 'بنحمّل صور المكان…')}</p>}
          {media.isError && <p role="alert" className="text-meta font-medium text-danger">{text('Could not load the place photos.', 'تعذر تحميل صور المكان.')}</p>}
          {!media.loading && !media.isError && !media.images.length && <p className="hm-meta">{text('This place has no photos yet. Add some in the Media tab.', 'المكان ملوش صور لسه. أضف صور من تبويب الوسائط.')}</p>}
        </Field>
      </fieldset>
    </form>
  </Sheet>;
}
