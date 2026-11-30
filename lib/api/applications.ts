import { adminApi } from './admin-client';

/**
 * Applications: a 5argny user asks to be a Travel Manager (mp, a lister) or a Place owner (subs).
 * The team negotiates, then approves, rejects, suspends or reactivates. The id of either kind
 * works on every route: the two tables never share an id.
 */
export const APPLICATIONS_API = '/v1/admin/applications';
export const ACCOUNT_LINKS_API = '/v1/admin/accounts';

export type ApplicationKind = 'mp' | 'subs';
export type ApplicationState = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ApplicationVerb = 'approve' | 'reject' | 'suspend' | 'reactivate';
export type PlanId = 'owner' | 'owner_plus';

export interface ApplicationRow {
  id: string;
  kind: ApplicationKind;
  state: ApplicationState;
  name: string;
  phone: string;
  city: string | null;
  userId: string;
  userEmail: string | null;
  userName: string | null;
  rejectionReason: string | null;
  negotiationNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  // Travel Manager
  listerKind?: 'agency' | 'guide' | 'individual';
  discountPercent?: number | null;
  // Place owner
  whatsapp?: string | null;
  address?: string | null;
  googleMapsUrl?: string | null;
  category?: string | null;
  notes?: string | null;
  placeId?: string | null;
  planId?: PlanId | null;
  planMonths?: number;
  priceNote?: string | null;
  subscriberId?: string | null;
}

export interface AuditEntry {
  id: string;
  action: string;
  adminId: string | null;
  userId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
}

export interface ApplicationDetail extends ApplicationRow { audit: AuditEntry[] }

export interface Negotiation {
  discountPercent?: number | null;
  planId?: PlanId | null;
  planMonths?: number;
  placeId?: string | null;
  priceNote?: string;
  notes?: string;
}

export interface LinkedUser { id: string; email: string; name: string }

export const applicationsApi = {
  list: (kind: ApplicationKind, state?: ApplicationState, q?: string) =>
    adminApi.get<{ items: ApplicationRow[] }>(APPLICATIONS_API, { kind, state, q: q?.trim() || undefined }),
  counts: () => adminApi.get<{ mp: number; subs: number; total: number }>(`${APPLICATIONS_API}/counts`),
  get: (id: string) => adminApi.get<ApplicationDetail>(`${APPLICATIONS_API}/${id}`),
  act: (id: string, verb: ApplicationVerb, reason?: string) =>
    adminApi.post<ApplicationDetail>(`${APPLICATIONS_API}/${id}/${verb}`, reason === undefined ? {} : { reason }),
  negotiate: (id: string, body: Negotiation) => adminApi.patch<ApplicationDetail>(`${APPLICATIONS_API}/${id}`, body),
  setDiscount: (agencyId: string, discountPercent: number | null) =>
    adminApi.patch<ApplicationDetail>(`${APPLICATIONS_API}/agencies/${agencyId}`, { discountPercent }),
  linkedUser: (kind: 'subscribers' | 'listers', id: string) =>
    adminApi.get<{ user: LinkedUser | null }>(`${ACCOUNT_LINKS_API}/${kind}/${id}/user`),
  link: (kind: 'subscribers' | 'listers', id: string, email: string) =>
    adminApi.put<{ user: LinkedUser | null }>(`${ACCOUNT_LINKS_API}/${kind}/${id}/user`, { email }),
  unlinkSubscriber: (id: string) => adminApi.delete<{ user: null }>(`${ACCOUNT_LINKS_API}/subscribers/${id}/user`),
};

/** What the person sees when a write is refused: the server's code, in plain words, in both languages. */
const MESSAGES: Record<string, [string, string]> = {
  PHONE_TAKEN: ['This phone already has a subscriber account. Link the user to that subscriber instead.', 'الرقم ده عليه حساب مشترك بالفعل. اربط المستخدم بالمشترك ده بدل ما تعمل حساب جديد.'],
  USER_ALREADY_LINKED: ['This user is already linked to someone else.', 'المستخدم ده مربوط بحساب تاني بالفعل.'],
  ALREADY_LINKED: ['This account is already linked to another user. Unlink it first.', 'الحساب ده مربوط بمستخدم تاني. فك الربط الأول.'],
  PLACE_REQUIRED: ['Pick the place this plan is for before approving.', 'اختار المكان اللي الباقة ليه قبل الموافقة.'],
  INVALID_STATE: ['This application changed. Reload it.', 'الطلب اتغيّر. حمّله تاني.'],
  ALREADY_DECIDED: ['The plan is fixed once an application is approved.', 'الباقة بتتثبّت بعد الموافقة.'],
  REASON_REQUIRED: ['Write the reason.', 'اكتب السبب.'],
  USER_NOT_FOUND: ['No 5argny user has this email.', 'مفيش مستخدم خرجني بالإيميل ده.'],
  PLAN_INACTIVE: ['This plan is not available for new subscriptions.', 'الباقة دي مش متاحة لاشتراكات جديدة.'],
  PLACE_ALREADY_OWNED: ['This place already belongs to another subscriber.', 'المكان ده تبع مشترك تاني.'],
  SUBSCRIPTION_OVERLAP: ['This place already has a subscription for these dates.', 'المكان ده عليه اشتراك في نفس الفترة.'],
  LISTER_NOT_FOUND: ['This lister no longer exists.', 'المنظّم ده مش موجود.'],
  APPLICATION_NOT_FOUND: ['This application no longer exists.', 'الطلب ده مش موجود.'],
};

export function applicationError(error: unknown, lang: 'en' | 'ar'): string {
  const code = (error as { code?: string } | null)?.code ?? '';
  const known = MESSAGES[code];
  if (known) return known[lang === 'ar' ? 1 : 0];
  return lang === 'ar' ? 'حصلت مشكلة. جرّب تاني.' : 'Something went wrong. Try again.';
}
