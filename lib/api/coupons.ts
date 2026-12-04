import { adminApi } from './admin-client';

/**
 * W67 row 19: the team gives one person a coupon, lists, revokes, and reads the redemptions (5argny pays).
 * Shapes from khargny-backend src/coupons (coupons.service.ts `view`, `redemptions`; coupons.api.test.ts).
 * Give and revoke are @JwtOnly on the backend (money): these calls always ride the team member's session.
 */
export const COUPONS_API = '/v1/admin/coupons';

export type CouponScope = 'place' | 'trip' | 'any_place';
export type CouponValueKind = 'percent' | 'egp';
export type CouponState = 'active' | 'used' | 'expired' | 'revoked';

export interface Coupon {
  id: string;
  userId: string;
  scopeType: CouponScope;
  place: { id: string; name: string | null; nameEn: string | null; slug: string | null } | null;
  trip: { id: string; title: string | null } | null;
  valueKind: CouponValueKind;
  value: number;
  capEgp: number | null;
  validFrom: string;
  validUntil: string;
  usesTotal: number;
  usesLeft: number;
  titleEn: string;
  titleAr: string;
  messageEn: string | null;
  messageAr: string | null;
  paidBy: string;
  state: CouponState;
  createdAt: string;
}

export interface CouponRedemption {
  id: string;
  couponId: string | null;
  couponTitleEn: string | null;
  couponTitleAr: string | null;
  userId: string | null;
  userName: string | null;
  redeemedByUserId: string | null;
  placeId: string | null;
  placeName: string | null;
  tripId: string | null;
  tripTitle: string | null;
  billEgp: number | null;
  amountEgp: number;
  paidBy: string;
  createdAt: string;
}

export interface CouponPage<T> { items: T[]; total: number; skip: number; limit: number }

export interface NewCoupon {
  scopeType: CouponScope;
  placeId: string | null;
  tripId: string | null;
  valueKind: CouponValueKind;
  value: number;
  capEgp: number | null;
  validFrom: string;
  validUntil: string;
  usesTotal: number;
  titleEn: string;
  titleAr: string;
  messageEn?: string;
  messageAr?: string;
}

export const couponsApi = {
  give: (userId: string, body: NewCoupon) => adminApi.post<Coupon>(`/v1/admin/accounts/${encodeURIComponent(userId)}/coupons`, body),
  list: (params: { status?: CouponState; userId?: string; skip?: number; limit?: number }) => adminApi.get<CouponPage<Coupon>>(COUPONS_API, params),
  revoke: (id: string, reason: string) => adminApi.post<Coupon>(`${COUPONS_API}/${id}/revoke`, { reason }),
  redemptions: (skip = 0, limit = 50) => adminApi.get<CouponPage<CouponRedemption>>(`${COUPONS_API}/redemptions`, { skip, limit }),
};

/** The sheet's fields; each backend 400 code lands under its own field. */
export type CouponField = 'scope' | 'value' | 'cap' | 'uses' | 'dates' | 'title' | 'message' | 'form';

const T = (en: string, ar: string) => ({ en, ar });

/**
 * Maps a backend refusal to the field it belongs to. BAD_VALUE covers the value, the cap and the uses:
 * the backend's own message says which one (coupons.service.ts validateCreate).
 */
export function couponError(error: unknown): { field: CouponField; en: string; ar: string } {
  // AdminApiError carries the backend's code; read it by shape so this stays a plain rule (and testable).
  const code = String((error as { code?: unknown } | null)?.code ?? '');
  const message = code ? String((error as { message?: unknown }).message ?? '') : '';
  switch (code) {
    case 'BAD_SCOPE': return { field: 'scope', ...T('Choose one place, one trip, or any place.', 'اختار مكان واحد، أو رحلة واحدة، أو أي مكان.') };
    case 'PLACE_NOT_FOUND': return { field: 'scope', ...T('This place is gone. Choose another one.', 'المكان ده مش موجود. اختار مكان تاني.') };
    case 'TRIP_NOT_FOUND': return { field: 'scope', ...T('This trip is gone. Choose another one.', 'الرحلة دي مش موجودة. اختار رحلة تانية.') };
    case 'BAD_VALUE':
      if (/needs a cap/i.test(message)) return { field: 'cap', ...T('A percent coupon needs a cap in EGP.', 'كوبون النسبة محتاج حد أقصى بالجنيه.') };
      if (/cap/i.test(message)) return { field: 'cap', ...T('The cap is a whole EGP amount, 1 to 100,000.', 'الحد الأقصى رقم صحيح بالجنيه، من 1 لـ 100,000.') };
      if (/uses/i.test(message)) return { field: 'uses', ...T('Uses are 1 to 100.', 'عدد المرات من 1 لـ 100.') };
      if (/percent is/i.test(message)) return { field: 'value', ...T('A percent is 1 to 100.', 'النسبة من 1 لـ 100.') };
      if (/EGP amount/i.test(message)) return { field: 'value', ...T('An EGP amount is 1 to 100,000.', 'المبلغ من 1 لـ 100,000 جنيه.') };
      return { field: 'value', ...T('Check the value.', 'راجع القيمة.') };
    case 'BAD_DATES': return { field: 'dates', ...T('Valid until must be after valid from, and in the future.', 'لحد إمتى لازم تكون بعد من إمتى، وفي المستقبل.') };
    case 'BAD_TITLE': return { field: 'title', ...T('Both titles are needed (120 characters at most).', 'العنوانين مطلوبين (120 حرف بالكتير).') };
    case 'BAD_MESSAGE': return { field: 'message', ...T('A message is 500 characters at most.', 'الرسالة 500 حرف بالكتير.') };
    case 'ACCOUNT_NOT_FOUND': return { field: 'form', ...T('This account no longer exists.', 'الحساب ده مش موجود.') };
    case 'FORBIDDEN': case 'INSUFFICIENT_PERMISSIONS': return { field: 'form', ...T('Your role can read coupons but not give them.', 'صلاحيتك بتقرا الكوبونات بس، مش بتدّيها.') };
    default: return { field: 'form', ...T('Could not give the coupon. Try again.', 'مقدرناش ندّي الكوبون. حاول تاني.') };
  }
}

/** "20% · up to 150 EGP" or "150 EGP". */
export function couponValueText(coupon: Pick<Coupon, 'valueKind' | 'value' | 'capEgp'>, lang: 'en' | 'ar'): string {
  const egp = (n: number) => lang === 'ar' ? `${n.toLocaleString('en-US')} جنيه` : `${n.toLocaleString('en-US')} EGP`;
  if (coupon.valueKind === 'percent') return `${coupon.value}%${coupon.capEgp !== null ? (lang === 'ar' ? ` · لحد ${egp(coupon.capEgp)}` : ` · up to ${egp(coupon.capEgp)}`) : ''}`;
  return egp(coupon.value);
}
