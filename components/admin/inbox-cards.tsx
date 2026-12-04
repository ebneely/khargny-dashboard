'use client';

// The Inbox queue card kit: one card, one grid, one section frame with its states, one confirm sheet.
// Every queue (Corrections, Reports, Photos, Renewals, Complete to publish, ...) renders through these.
import * as React from 'react';
import { Clock } from 'lucide-react';
import { Chip } from '@/components/hallmark/chip';
import { EmptyState, ErrorState } from '@/components/hallmark/feedback';
import { Button as KitButton } from '@/components/hallmark/button';
import { Field, Input } from '@/components/hallmark/fields';
import { Segmented } from '@/components/hallmark/segmented';
import { Sheet } from '@/components/hallmark/sheet';
import { RequestError, useSubscriberText, type ActionField, type ActionSpec } from './subscriber-ui';
import { useDashboardCopy } from './dashboard-text';
import { AdminApiError } from '@/lib/api/admin-client';
import { dashboardDate } from '@/lib/dashboard-date';
import { AR_LOCALE } from '@/lib/locale';
import type { QueueView } from '@/lib/queue-view';

/** 1 column, 2 from 1280 px, 3 from 1920 px; each card keeps its own height (a short card never stretches to a tall neighbour). */
export const CARD_GRID = 'grid grid-cols-1 items-start gap-3 min-[1280px]:grid-cols-2 min-[1920px]:grid-cols-3';

/** One queue card on the page background: rounded, hairline edge, selection ring for J/K.
 *  A decided row sets `keyboard={false}`: J/K/A/R walk the waiting rows only, whatever the view. */
export function QueueCard({ children, className, keyboard = true, ...rest }: React.ComponentProps<'div'> & { keyboard?: boolean }) {
  return <div {...rest} data-inbox-row={keyboard ? '' : undefined} className={`rounded-2xl bg-content p-4 shadow-[0_0_0_1px_var(--line)] transition-shadow data-[selected=true]:shadow-[0_0_0_2px_var(--tint),0_0_0_1px_var(--line)] ${className ?? ''}`}>{children}</div>;
}

/** The card row that names the thing and carries its actions: bold name, chips, pills at the end. */
export function CardHead({ name, chips, actions }: { name: React.ReactNode; chips?: React.ReactNode; actions?: React.ReactNode }) {
  return <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="min-w-0 truncate text-body font-bold text-label">{name}</span>
      {chips}
    </div>
    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
  </div>;
}

/** The small chips under a card's facts: source, history, age. */
export function CardMeta({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5">{children}</div>;
}


/** Skeleton cards shaped like the queue's cards: never a centred spinner (vimpeccable §0b). */
export function SkeletonCards({ cards = 4 }: { cards?: number }) {
  return <div className={CARD_GRID}>
    {Array.from({ length: cards }, (_, i) => (
      <div key={i} role="status" className="rounded-2xl bg-grouped p-4">
        <span className="block h-4 w-1/3 animate-pulse rounded-full bg-fill-strong motion-reduce:animate-none" />
        <span className="mt-3 block h-9 animate-pulse rounded-xl bg-fill-strong motion-reduce:animate-none" style={{ width: '88%' }} />
        <span className="mt-2 block h-9 animate-pulse rounded-xl bg-fill-strong motion-reduce:animate-none" style={{ width: '64%' }} />
      </div>
    ))}
  </div>;
}

/** Age since it arrived, with the clock icon. */
export function Age({ createdAt }: { createdAt: string }) {
  const { text, lang } = useSubscriberText();
  const [now, setNow] = React.useState(() => Date.now());
  // The age text keeps itself fresh while the page stays open.
  React.useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);
  const hours = Math.max(0, Math.floor((now - Date.parse(createdAt)) / 3_600_000));
  const age = hours < 1 ? text('Under 1 hour ago', 'من أقل من ساعة') : hours < 48 ? text(`${hours} h ago`, `من ${hours} ساعة`) : text(`${Math.floor(hours / 24)} days ago`, `من ${Math.floor(hours / 24)} يوم`);
  const full = new Intl.DateTimeFormat(lang === 'ar' ? AR_LOCALE : 'en-US', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short', hour12: true }).format(new Date(createdAt));
  return <CardMeta>
    <Chip tone="basalt" icon={<Clock aria-hidden />} title={full}>{age}</Chip>
  </CardMeta>;
}

/**
 * One queue: title with the count chip, optional actions at the end, then exactly one of: skeleton cards
 * (first load only; a refetch keeps the old cards), an error with Try again, an empty state that teaches
 * the next step, or the cards in the grid.
 */
export function QueueSection({ title, count, actions, intro, loading, error, onRetry, empty, children }: {
  title: string; count?: number; actions?: React.ReactNode; intro?: React.ReactNode; loading: boolean; error?: string | null; onRetry: () => void;
  /** Set when the list is empty: its title, the sentence that says what happens next, and an optional pill. */
  empty?: { title: string; body?: string; action?: React.ReactNode } | null; children: React.ReactNode;
}) {
  const copy = useDashboardCopy();
  return <section aria-label={title} className="min-w-0 space-y-3">
    <header className="flex flex-wrap items-center gap-2">
      <h2 className="text-title font-bold">{title}</h2>
      {Boolean(count) && <Chip tone="neutral" className="tabular-nums">{count}</Chip>}
      {actions && <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
    {intro}
    {loading ? <SkeletonCards />
      : error ? <ErrorState retryLabel={copy('Try again')} message={error} onRetry={onRetry} />
      : empty ? <EmptyState title={empty.title} body={empty.body} action={empty.action} />
      : <div className={CARD_GRID}>{children}</div>}
  </section>;
}

/** The All / Waiting / Done switch every review queue carries in its header actions (b43 W21). */
export function QueueViewSegmented({ view, onChange }: { view: QueueView; onChange: (view: QueueView) => void }) {
  const { text } = useSubscriberText();
  return <Segmented<QueueView> size="sm" label={text('Queue view', 'عرض القائمة')} value={view} onChange={onChange} options={[
    { value: 'all', label: text('All', 'الكل') },
    { value: 'waiting', label: text('Waiting', 'مستني') },
    { value: 'done', label: text('Done', 'خلص') },
  ]} />;
}

/** The empty title of a queue's view: one line, in both languages, per view. */
export function queueEmptyTitle(view: QueueView, text: (en: string, ar: string) => string): string {
  return view === 'waiting' ? text('Nothing waiting.', 'مفيش حاجة مستنية.')
    : view === 'done' ? text('Nothing decided yet.', 'لسه مفيش حاجة اتقررت.')
    : text('Nothing here yet.', 'مفيش حاجة هنا لسه.');
}

/** A decided row's outcome, in words — never colour alone; an unseen state value shows as it is. */
export function OutcomeChip({ state }: { state: string | null | undefined }) {
  const { text } = useSubscriberText();
  const outcomes: Record<string, { label: string; tone: 'lapis' | 'faience' | 'amber' | 'amethyst' | 'malachite' | 'carnelian' | 'basalt' | 'neutral' | 'ink' | 'gold' }> = {
    applied: { label: text('Applied', 'اتطبق'), tone: 'malachite' },
    approved: { label: text('Approved', 'اتوافق عليه'), tone: 'malachite' },
    confirmed: { label: text('Approved', 'اتوافق عليه'), tone: 'malachite' },
    published: { label: text('Approved', 'اتوافق عليه'), tone: 'malachite' },
    verified: { label: text('Approved', 'اتوافق عليه'), tone: 'malachite' },
    done: { label: text('Done', 'خلص'), tone: 'malachite' },
    rejected: { label: text('Rejected', 'اترفض'), tone: 'carnelian' },
    declined: { label: text('Declined', 'اترفض'), tone: 'carnelian' },
    closed: { label: text('Closed', 'اتقفل'), tone: 'basalt' },
    cancelled: { label: text('Closed', 'اتقفل'), tone: 'basalt' },
  };
  const outcome = outcomes[String(state ?? '').toLowerCase()];
  return <Chip tone={outcome?.tone ?? 'neutral'}>{outcome?.label ?? String(state ?? '')}</Chip>;
}

/** When it was decided and the reply kept with it: the date, then the reason under it, one line. */
export function DecidedMeta({ decidedAt, note }: { decidedAt?: string | null; note?: string | null }) {
  const { lang } = useSubscriberText();
  return <CardMeta>
    {decidedAt && <Chip tone="neutral" className="tabular-nums">{dashboardDate(decidedAt, lang)}</Chip>}
    {note && <p className="w-full min-w-0 truncate text-meta text-hm-secondary" dir="auto" title={note}>{note}</p>}
  </CardMeta>;
}

/** The kit's Sheet/Dialog for the queue confirmations (Apply, Reject, Close, Done, Decline). */
export function KitActionDialog({ action, onClose }: { action: ActionSpec | null; onClose: () => void }) {
  return action ? <ActiveKitActionDialog key={`${action.title}-${JSON.stringify(action.fields)}`} action={action} onClose={onClose} /> : null;
}

function ActiveKitActionDialog({ action, onClose }: { action: ActionSpec; onClose: () => void }) {
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const submitting = React.useRef(false);
  const { text, lang } = useSubscriberText();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [values, setValues] = React.useState<Record<string, string | boolean>>(() => Object.fromEntries((action.fields ?? []).map((field) => [field.name, field.value ?? (field.type === 'checkbox' ? false : '')])));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!action || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(''); setFieldErrors({});
    try {
      await action.submit(values, idempotencyKey);
      onClose();
    } catch (caught) {
      const validation = subscriberInlineErrors(caught, lang);
      setFieldErrors(validation.fields); setError(validation.message);
    } finally { submitting.current = false; setBusy(false); }
  };
  return <Sheet open={Boolean(action)} onOpenChange={(open) => { if (!open && !busy) onClose(); }} title={action.title} description={action.description ?? text('Changes are saved only after confirmation.', 'لن يتم حفظ التغييرات إلا بعد التأكيد.')}
    footer={<>
      <KitButton variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</KitButton>
      <KitButton type="submit" form="kit-action-form" variant={action.destructive ? 'danger' : 'primary'} pending={busy}>{busy ? text('Saving…', 'جارٍ الحفظ…') : text('Confirm', 'تأكيد')}</KitButton>
    </>}>
    <form id="kit-action-form" onSubmit={submit} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4">
        {(action.fields ?? []).map((field: ActionField) => <Field key={field.name} label={field.label} error={fieldErrors[field.name]} required={field.required} optional={!field.required && field.type !== 'checkbox' && undefined}>
          {field.type === 'textarea' ? <textarea className="hm-field" required={field.required} value={String(values[field.name] ?? '')} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />
            : field.type === 'checkbox' ? null
            : <Input type={field.type ?? 'text'} placeholder={field.placeholder} required={field.required} dir={field.type === 'tel' ? 'ltr' : undefined} value={String(values[field.name] ?? '')} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />}
        </Field>)}
      </fieldset>
      {error && <RequestError message={error} />}
    </form>
  </Sheet>;
}

/** Field errors inline under the field (VALIDATION_ERROR), anything else as one plain line. */
function subscriberInlineErrors(error: unknown, lang: 'ar' | 'en') {
  const fields: Record<string, string> = {};
  let message = '';
  if (error instanceof AdminApiError && error.code === 'VALIDATION_ERROR') {
    for (const [name, messageText] of Object.entries(error.fields)) fields[name] = messageText;
  } else if (error instanceof Error && error.message && error.message !== 'Failed to fetch') {
    message = error.message;
  }
  const fallback = lang === 'ar' ? 'تعذر إكمال الطلب. تحقق من الاتصال ثم أعد المحاولة.' : 'Request failed. Check your connection and retry.';
  return { fields, message: message || fallback };
}
