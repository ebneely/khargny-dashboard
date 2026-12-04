'use client';

// W67 row 19: the small coupon pieces the Coupons page and the account panel share: the state chip,
// the scope words, and the revoke confirmation (a required reason; POST /admin/coupons/:id/revoke).
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Banner } from '@/components/hallmark/feedback';
import { Field, TextArea } from '@/components/hallmark/fields';
import { Sheet } from '@/components/hallmark/sheet';
import { AdminApiError } from '@/lib/api/admin-client';
import { couponsApi, couponValueText, type Coupon, type CouponState } from '@/lib/api/coupons';
import { useSubscriberText } from '../subscriber-ui';

export const COUPON_STATE: Record<CouponState, { en: string; ar: string; tone: 'malachite' | 'basalt' | 'amber' | 'carnelian' }> = {
  active: { en: 'Active', ar: 'شغّال', tone: 'malachite' },
  used: { en: 'Used', ar: 'اتستخدم', tone: 'basalt' },
  expired: { en: 'Expired', ar: 'خلص', tone: 'amber' },
  revoked: { en: 'Revoked', ar: 'اتلغى', tone: 'carnelian' },
};

export function CouponStateChip({ state }: { state: CouponState }) {
  const { text } = useSubscriberText();
  const chip = COUPON_STATE[state] ?? COUPON_STATE.active;
  return <Chip tone={chip.tone}>{text(chip.en, chip.ar)}</Chip>;
}

export function couponScopeText(coupon: Coupon, text: (en: string, ar: string) => string, pick: (ar: string, en?: string | null) => string) {
  if (coupon.scopeType === 'any_place') return text('Any place', 'أي مكان');
  if (coupon.scopeType === 'trip') return coupon.trip?.title ?? text('A trip', 'رحلة');
  return coupon.place ? pick(coupon.place.name ?? '', coupon.place.nameEn) || text('A place', 'مكان') : text('A place', 'مكان');
}

export function CouponValue({ coupon }: { coupon: Coupon }) {
  const { lang } = useSubscriberText();
  return <span className="tabular-nums" dir="auto">{couponValueText(coupon, lang)}</span>;
}

/** Revoke with a reason (500 characters at most). REASON_REQUIRED and COUPON_REVOKED show inline. */
export function RevokeCouponSheet({ coupon, onClose, onRevoked }: { coupon: Coupon | null; onClose: () => void; onRevoked: () => void }) {
  const { text, lang } = useSubscriberText();
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [shownId, setShownId] = React.useState(coupon?.id);
  if (shownId !== coupon?.id) { setShownId(coupon?.id); setReason(''); setError(''); }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!coupon || busy) return;
    if (!reason.trim()) { setError(text('Say why it is revoked.', 'قول ليه بيتلغى.')); return; }
    setBusy(true); setError('');
    try {
      await couponsApi.revoke(coupon.id, reason.trim());
      toast.success(text(`Revoked “${coupon.titleEn}”.`, `اتلغى «${coupon.titleAr}».`));
      onRevoked();
      onClose();
    } catch (caught) {
      const code = caught instanceof AdminApiError ? caught.code : '';
      setError(code === 'REASON_REQUIRED' ? text('Say why it is revoked (500 characters at most).', 'قول ليه بيتلغى (500 حرف بالكتير).')
        : code === 'COUPON_REVOKED' ? text('Someone already revoked it. The list is refreshed.', 'حد لغاه قبلك. القائمة اتحدّثت.')
        : code === 'COUPON_NOT_FOUND' ? text('This coupon is gone.', 'الكوبون ده مش موجود.')
        : text('Could not revoke it. Try again.', 'مقدرناش نلغيه. حاول تاني.'));
      if (code === 'COUPON_REVOKED') onRevoked();
    } finally { setBusy(false); }
  };
  return <Sheet open={Boolean(coupon)} onOpenChange={(open) => { if (!open && !busy) onClose(); }} title={text('Revoke this coupon?', 'تلغي الكوبون ده؟')}
    description={coupon ? `${lang === 'ar' ? coupon.titleAr : coupon.titleEn} · ${couponValueText(coupon, lang)}` : undefined}
    footer={<>
      <Button variant="quiet" disabled={busy} onClick={onClose}>{text('Back', 'رجوع')}</Button>
      <Button type="submit" form="revoke-coupon-form" variant="danger" pending={busy}>{busy ? text('Revoking…', 'بيتلغى…') : text('Revoke', 'إلغاء الكوبون')}</Button>
    </>}>
    <form id="revoke-coupon-form" noValidate onSubmit={submit} className="space-y-4">
      <Banner tone="warn">{text('The person can no longer use it. This cannot be undone.', 'الشخص مش هيقدر يستخدمه تاني. مفيش رجوع في دي.')}</Banner>
      <Field label={text('Reason', 'السبب')} required error={error || undefined} htmlFor="revoke-reason">
        <TextArea id="revoke-reason" rows={3} maxLength={500} disabled={busy} value={reason} aria-invalid={Boolean(error)} onChange={(event) => setReason(event.target.value)} placeholder={text('Why it is revoked', 'ليه بيتلغى')} />
      </Field>
    </form>
  </Sheet>;
}
