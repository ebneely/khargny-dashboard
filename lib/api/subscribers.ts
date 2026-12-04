import type { AdminPlace } from './types';
import type { PlanKey, PlanKind } from './plans';

export function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export type Money = string | null;
export type PaymentMethod = 'cash' | 'instapay' | 'bank_transfer' | 'wallet' | 'other';
export type RenewalFilter = 'ending_soon' | 'awaiting_review' | 'in_grace' | 'ended';
export interface TimeLeft {
  state: 'active' | RenewalFilter;
  days: number;
  graceUntil?: string;
}
export interface SubscriberPlace {
  cover?: string | null;
  coverImage?: string | null;
  coverImageDimensions?: { width: number; height: number } | null;
  subscriber?: { id: string; name: string; isBrand?: boolean } | null;
  id: string;
  name: string;
  nameEn: string | null;
  slug: string;
  cityId: string;
}
export interface Payment {
  id: string;
  amount: Money;
  currency: 'EGP';
  method: PaymentMethod;
  paidAt: string;
  notes: string | null;
  recordedBy: { id: string; email: string };
}
export interface Subscription {
  id: string;
  subscriberId: string;
  placeId: string;
  planName: string;
  plan?: PlanKey;
  planKind?: PlanKind;
  trialUsedOn?: string | null;
  changedFromId?: string | null;
  supersededAt?: string | null;
  startDate: string;
  endDate: string;
  graceUntil?: string | null;
  timeLeft?: TimeLeft;
  status: 'scheduled' | 'active' | 'expired' | 'cancelled';
  notes: string | null;
  cancelledAt: string | null;
  payments: Payment[];
  paidTotal: Money;
}
export interface Visit {
  id: string;
  subscriberId: string | null;
  placeId: string;
  visitedAt: string;
  visitedBy: { id: string; email: string };
  notes: string | null;
  consent: boolean;
  imageCount: number;
  videoCount: number;
}
export interface SubscriberAccount {
  id: string;
  subscriberId: string;
  phone: string;
  status: 'active' | 'suspended';
  lastLoginAt: string | null;
  createdAt: string;
}
export interface Subscriber {
  isBrand?: boolean;
  /** Owner photo permissions (khargny-backend#52). */
  canUploadPhotos?: boolean;
  canDeletePhotos?: boolean;
  id: string;
  name: string;
  phone: string;
  whatsapp: string | null;
  email: string | null;
  notes: string | null;
  status: 'active' | 'inactive';
  createdAt: string;
  places: SubscriberPlace[];
  currentSubscription: Subscription | null;
  paidTotal: Money;
  account: SubscriberAccount | null;
}
export interface SubscriberDetail extends Subscriber {
  subscriptions: Subscription[];
  visits: Visit[];
}
export interface SubscriberSummary {
  endingSoon?: number;
  awaitingReview?: number;
  inGrace?: number;
  ended?: number;
  brands?: number;
  revenueThisMonthBrands?: Money;
  active: number;
  expiringWithin30Days: number;
  revenueThisMonth: Money;
}
export interface SubscriberSettings {
  renewalPhone: string | null;
  renewalWhatsapp: string | null;
}
export interface MenuSection {
  id: string;
  nameAr: string;
  nameEn?: string | null;
  sortOrder?: number;
}
export interface MenuItem {
  id: string;
  sectionId: string | null;
  nameAr: string;
  nameEn?: string | null;
  /** Mandatory (row 7): the backend refuses an item without it. */
  description?: string | null;
  price: string;
  available: boolean;
  hidden: boolean;
  sortOrder?: number;
  image?: { url: string; thumb?: string; small?: string; medium?: string; /** Row 11: the display frame. */ focus?: { x: number; y: number; zoom: number } | null } | null;
  /** Optional video beside the photo (row 263). */
  video?: { type: 'video'; url: string; posterUrl: string } | null;
  updatedAt?: string;
}
export interface PlaceMenu {
  placeId: string;
  hidden: boolean;
  sections: MenuSection[];
  items: MenuItem[];
}
export interface PriceSuggestion {
  suggestedLevel: number | null;
  itemCount: number;
  medianPrice: Money;
  currentLevel: number | null;
  verified: boolean;
  verifiedAt: string | null;
  verifiedBy: { id: string; email: string } | null;
}
export type PlaceDetailResponse = AdminPlace | { place: AdminPlace };

export function isEgyptianMobile(value: string): boolean {
  return /^(?:01\d{9}|(?:\+20|0020|20)1\d{9})$/.test(value.trim());
}

export function lastSubscriberPage(skip: number, total: number, limit: number): number {
  return Math.min(skip, Math.max(0, Math.ceil(total / limit) - 1) * limit);
}

export function validateMenuImage(file: Pick<File, 'type' | 'size'>): void {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('INVALID_MENU_IMAGE_TYPE');
  if (file.size > 5 * 1024 * 1024) throw new Error('MENU_IMAGE_TOO_LARGE');
}

export function decimalMoney(value: string): string {
  const trimmed = value.trim().replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x660)).replace(/\u066B/g, '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) throw new Error('INVALID_AMOUNT');
  const [whole, fraction = ''] = trimmed.split('.');
  return `${whole.replace(/^0+(?=\d)/, '')}.${fraction.padEnd(2, '0')}`;
}

export function cairoDate(): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** GET /v1/admin/places/:id/owner — the active owner, or null, plus the kept link history. */
export interface PlaceOwner {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  plan: PlanKey | null;
  planKind: PlanKind | null;
  status: 'active' | 'scheduled' | 'expired' | 'cancelled' | null;
  renewalDate: string | null;
  monthlyPrice: Money;
  since: string | null;
}

export interface PlaceOwnerHistory {
  id: string;
  subscriberId: string;
  subscriberName: string;
  linkedAt: string;
  linkedBy: string | null;
  unlinkedAt: string | null;
  unlinkedBy: string | null;
}

export interface PlaceOwnerResponse {
  owner: PlaceOwner | null;
  history: PlaceOwnerHistory[];
}

export interface PlaceOwnerInvite {
  phone: string | null;
  temporaryPassword: string;
}

/** GET /v1/admin/subscribers/:id/places — every linked place with its money and ads. */
export interface SubscriberPlaceOverview {
  id: string;
  name: string;
  nameEn: string | null;
  slug: string;
  cityId: string;
  city: { id: string; name: string; nameEn: string | null } | null;
  category: { nameAr: string; nameEn: string | null } | null;
  coverImage: string | null;
  plan: PlanKey | null;
  planKind: PlanKind | null;
  monthlyPrice: Money;
  adsRunning: number;
  status: 'active' | 'scheduled' | 'expired' | 'cancelled' | null;
  renewalDate: string | null;
}
