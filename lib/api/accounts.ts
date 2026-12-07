import { adminApi } from './admin-client';
import type { PlaceOwnerResponse } from './subscribers';

/** Accounts: every 5argny user, the devices tied to them, the two options the team switches, and the monetize requests. */
export const ACCOUNTS_API = '/v1/admin/accounts';
export const MONETIZE_API = '/v1/admin/monetize-requests';

export interface AccountRow {
  id: string; name: string; email: string; phone: string; createdAt: string;
  canListTrips: boolean; canListPlace: boolean; tester?: boolean; devices: number; lastSeenAt: string | null; saved: number;
  bannedAt: string | null; banReason: string | null; deletedAt: string | null;
}
export interface AccountDevice { guestId: string; platform: string | null; firstLinkedAt: string; linkedAt: string; lastSeenAt: string }
export interface AccountAudit { id: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; createdAt: string; adminEmail: string | null }
export interface AccountDetail {
  id: string; name: string; email: string; phone: string; createdAt: string;
  options: { canListTrips: boolean; canListPlace: boolean; tester?: boolean; termsAcceptedAt: string | null; termsVersion: string | null };
  devices: AccountDevice[]; bannedAt: string | null; banReason: string | null; deletedAt: string | null;
  activity: {
    saved: number; placeLikes: number; tripLikes: number; placesViewed: number; sessions: number; searches: number;
    recentSaved: { placeId: string; name: string; slug: string; savedAt: string }[];
    lastArea: { cityAr: string | null; cityEn: string | null; region: string | null; country: string | null; at: string } | null;
  };
  audit: AccountAudit[];
}
export type MonetizeState = 'pending' | 'approved' | 'declined';
/** A subscriber who owns places but never made an app account (GET owners-without-sign-in). */
export interface OwnerWithoutSignIn {
  id: string; name: string; phone: string; email: string | null; status: string; placesCount: number;
}
export interface MonetizeRow {
  id: string; state: MonetizeState; reason: string | null; createdAt: string; decidedAt: string | null;
  userId: string; name: string; email: string; phone: string; canListTrips: boolean; canListPlace: boolean;
}

export const accountsApi = {
  list: (q: string, offset = 0) => adminApi.get<{ items: AccountRow[]; total: number }>(ACCOUNTS_API, { q: q.trim() || undefined, limit: 50, offset }),
  get: (id: string) => adminApi.get<AccountDetail>(`${ACCOUNTS_API}/${encodeURIComponent(id)}`),
  edit: (id: string, body: { name?: string; email?: string; phone?: string }) =>
    adminApi.patch<AccountDetail>(`${ACCOUNTS_API}/${encodeURIComponent(id)}`, body),
  ban: (id: string, reason: string) => adminApi.post<AccountDetail>(`${ACCOUNTS_API}/${encodeURIComponent(id)}/ban`, { reason }),
  unban: (id: string) => adminApi.post<AccountDetail>(`${ACCOUNTS_API}/${encodeURIComponent(id)}/unban`),
  remove: (id: string) => adminApi.post<unknown>(`${ACCOUNTS_API}/${encodeURIComponent(id)}/delete`),
  setOptions: (id: string, body: { canListTrips?: boolean; canListPlace?: boolean; tester?: boolean }) =>
    adminApi.patch<{ canListTrips: boolean; canListPlace: boolean; tester?: boolean }>(`${ACCOUNTS_API}/${encodeURIComponent(id)}/options`, body),
  monetize: (state?: MonetizeState) => adminApi.get<{ items: MonetizeRow[]; pending: number }>(MONETIZE_API, { state }),
  ownersWithoutSignIn: () => adminApi.get<{ items: OwnerWithoutSignIn[] }>(`${ACCOUNTS_API}/owners-without-sign-in`),
  /** Deletes an owner without sign-in: their login, phone and place links go; the places stay. */
  removeOwner: (id: string) => adminApi.delete<{ id: string }>(`/v1/admin/subscribers/${encodeURIComponent(id)}`),
  placeOwnerFromAccount: (placeId: string, userId: string) =>
    adminApi.post<PlaceOwnerResponse>(`/v1/admin/places/${encodeURIComponent(placeId)}/owner/from-account`, { userId }),
  approveMonetize: (id: string, body: { canListTrips: boolean; canListPlace: boolean }) => adminApi.post<unknown>(`${MONETIZE_API}/${id}/approve`, body),
  declineMonetize: (id: string, reason: string) => adminApi.post<unknown>(`${MONETIZE_API}/${id}/decline`, { reason }),
};

const MESSAGES: Record<string, [string, string]> = {
  PHONE_TAKEN: ['This phone is already used by another owner account.', 'الرقم ده مستخدم في حساب مالك تاني.'],
  REQUEST_DECIDED: ['This request was already decided. Reload.', 'الطلب ده اتقرر فيه بالفعل. حمّل تاني.'],
  NOTHING_TO_ENABLE: ['Choose trips, place or both.', 'اختار الرحلات أو المكان أو الاتنين.'],
  ACCOUNT_NOT_FOUND: ['This account no longer exists.', 'الحساب ده مش موجود.'],
  EMAIL_TAKEN: ['This email is used by another account.', 'الإيميل ده مستخدم في حساب تاني.'],
  ACCOUNT_DELETED: ['This account was deleted.', 'الحساب ده اتمسح.'],
  NOTHING_TO_CHANGE: ['Nothing to change. Edit at least one field.', 'مفيش حاجة تتغير. عدّل حقل على الأقل.'],
  PLACE_ALREADY_OWNED: ['This place already has an owner. Unlink that owner first.', 'المكان ده له مالك خلاص. فك ارتباط المالك الأول.'],
  USER_ALREADY_LINKED: ['This app account is already linked to an owner.', 'الحساب ده مرتبط بمالك تاني بالفعل.'],
  ACCOUNT_BANNED: ['This account is banned. Unban it first.', 'الحساب ده محظور. ألغِ الحظر الأول.'],
  INVALID_PHONE: ['Enter a valid Egyptian phone number.', 'اكتب رقم موبايل مصري صحيح.'],
  PHONE_NOT_VERIFIED: ["This person hasn't confirmed their phone yet, so they can't become an owner.", 'الشخص ده لسه ما أكدش رقمه، فمش هينفع بقى مالك.'],
  SUBSCRIBER_DELETED: ['This subscriber was deleted.', 'المشترك ده اتمسح.'],
  USER_NOT_FOUND: ['This user no longer exists.', 'المستخدم ده مش موجود.'],
  PLACE_NOT_FOUND: ['This place no longer exists.', 'المكان ده مش موجود.'],
  ACCOUNT_ALREADY_EXISTS: ['An account with these details already exists.', 'في حساب بالبيانات دي موجود بالفعل.'],
};
/** One Accounts list: app accounts that still exist (deleted ones are anonymised clutter), then owners without sign-in
 * matching the same search. `total` drops the deleted rows this page hid so "Showing X of Y" counts visible rows. */
export function mergeAccountsList(page: { items: AccountRow[]; total: number } | null, owners: OwnerWithoutSignIn[], query: string) {
  const items = page?.items ?? [];
  const accounts = items.filter((row) => !row.deletedAt);
  const total = Math.max(accounts.length, (page?.total ?? 0) - (items.length - accounts.length));
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  const matching = q ? owners.filter((owner) => owner.name.toLowerCase().includes(q)
    || (owner.email ?? '').toLowerCase().includes(q)
    || owner.phone.includes(q)
    || (digits.length > 0 && digits.length === q.replace(/[\s\-+()]/g, '').length && owner.phone.replace(/\D/g, '').includes(digits))) : owners;
  return { accounts, total, owners: matching };
}

export function accountError(error: unknown, lang: 'en' | 'ar'): string {
  const known = MESSAGES[(error as { code?: string } | null)?.code ?? ''];
  if (known) return known[lang === 'ar' ? 1 : 0];
  return lang === 'ar' ? 'حصلت مشكلة. جرّب تاني.' : 'Something went wrong. Try again.';
}
