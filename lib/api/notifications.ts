import { adminApi } from '@/lib/api/admin-client';

// The Inbox's notifications feed (b43 W18): GET /v1/admin/notifications, newest first, the last
// 90 days. The backend may not be deployed yet — callers treat a 404 as "arrives with the next
// backend update", not as a failure of the page.

export const NOTIFICATION_KINDS = ['correction', 'report', 'owner_request', 'photo', 'video', 'owner_event', 'message', 'renewal', 'place_application', 'monetize', 'lister_application', 'host_papers', 'scan_request', 'trip', 'trip_report'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_CATEGORIES = ['requests', 'content', 'reports', 'messages', 'money'] as const;
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export interface Notification {
  id: string;
  kind: NotificationKind;
  category: NotificationCategory;
  createdAt: string;
  /** Someone still has to answer it (the row carries a Waiting chip). */
  waiting: boolean;
  /** A trip's or a scan requester's name, when the kind has one. */
  title: string | null;
  placeId: string | null;
  placeName: string | null;
  placeNameEn: string | null;
  who: string | null;
}

export interface NotificationsPage { items: Notification[]; next: string | null }

/** One page of 50; `before: next` (the cursor) returns the page after it. */
export function loadNotifications({ category, before }: { category?: NotificationCategory; before?: string } = {}): Promise<NotificationsPage> {
  return adminApi.get<NotificationsPage>('/v1/admin/notifications', { category, before, limit: 50 });
}

/** Where one notification opens: its list in Applications (W17); trips open the Marketplace. */
export function notificationHref(n: Notification): string {
  switch (n.kind) {
    case 'correction': return '/dashboard/applications?kind=corrections';
    case 'report': return '/dashboard/applications?kind=reports';
    case 'owner_request': return '/dashboard/applications?kind=owner-requests';
    case 'photo': return '/dashboard/applications?kind=photos';
    case 'video': return '/dashboard/applications?kind=photos';
    case 'owner_event': return '/dashboard/applications?kind=owner-events';
    case 'message': return '/dashboard/applications?kind=messages';
    case 'renewal': return '/dashboard/applications?kind=renewals';
    case 'place_application': return '/dashboard/applications?kind=subs';
    case 'monetize': return '/dashboard/applications?kind=monetize';
    case 'lister_application': return '/dashboard/applications?kind=mp';
    case 'host_papers': return '/dashboard/applications?kind=lister-documents';
    case 'scan_request': return '/dashboard/applications?kind=scan-requests';
    case 'trip_report': return '/dashboard/applications?kind=trip-reports';
    case 'trip': return '/dashboard/marketplace';
  }
}

/**
 * The row's one line, built from the kind: English pages use the place's English name when the
 * backend sent one; a missing place or person falls back to "a place" / "someone", never a blank.
 */
export function notificationText(n: Notification, lang: 'en' | 'ar'): string {
  const en = lang === 'en';
  const place = en ? (n.placeNameEn || n.placeName || 'a place') : (n.placeName || n.placeNameEn || 'بدون اسم');
  const who = n.who || (en ? 'someone' : 'حد');
  const title = (n.title ?? '').trim();
  const fill = (line: string) => line.replace('{place}', place).replace('{who}', who).replace('{title}', title);
  switch (n.kind) {
    case 'correction': return fill(en ? 'New correction for {place}' : 'تصحيح جديد لمكان {place}');
    case 'report': return en ? 'New report' : 'بلاغ جديد';
    case 'owner_request': return fill(en ? 'Owner request for {place}' : 'طلب من صاحب {place}');
    case 'photo': return fill(en ? 'New photo for {place}' : 'صورة جديدة لمكان {place}');
    case 'video': return fill(en ? 'New video for {place}' : 'فيديو جديد لمكان {place}');
    case 'owner_event': return fill(en ? 'New event from the owner of {place}' : 'فعالية جديدة من صاحب {place}');
    case 'message': return fill(en ? 'Message from {who}' : 'رسالة من {who}');
    case 'renewal': return fill(en ? 'Renewal receipt for {place}' : 'إيصال تجديد لمكان {place}');
    case 'place_application': return fill(en ? '{who} asked to own a place' : '{who} طلب ملكية مكان');
    case 'monetize': return fill(en ? '{who} asked to monetize' : '{who} طلب يكسب معانا');
    case 'lister_application': return fill(en ? '{who} applied to be a Travel Manager' : '{who} قدّم يبقى منظّم رحلات');
    case 'host_papers': return fill(en ? 'Host papers from {who}' : 'أوراق منظّم رحلات من {who}');
    case 'scan_request': return title
      ? fill(en ? 'Trip Manager {title} asked for QR scan access' : 'منظّم الرحلات {title} طلب صلاحية مسح الـQR')
      : (en ? 'A Travel Manager asked for QR scan access' : 'منظّم رحلات طلب صلاحية مسح الـQR');
    case 'trip': return title
      ? fill(en ? 'New trip {title} by {who}' : 'رحلة جديدة {title} من {who}')
      : fill(en ? 'New trip by {who}' : 'رحلة جديدة من {who}');
    case 'trip_report': return en ? 'New report on a trip' : 'بلاغ جديد على رحلة';
  }
}
