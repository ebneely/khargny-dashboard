import { describe, expect, it, vi } from 'vitest';

// The pure helpers are under test; the HTTP client (and its '@/' imports) is not needed.
vi.mock('./admin-client', () => ({ adminApi: {} }));
import { NOTIFICATION_KINDS, notificationHref, notificationText, type Notification } from './notifications';

const row = (kind: Notification['kind'], over: Partial<Notification> = {}): Notification => ({
  id: 'n1', kind, category: 'requests', createdAt: '2026-12-03T12:04:00Z', waiting: false,
  title: null, placeId: null, placeName: null, placeNameEn: null, who: null, ...over,
});

describe('notificationHref', () => {
  const hrefs: Record<Notification['kind'], string> = {
    correction: '/dashboard/applications?kind=corrections',
    report: '/dashboard/applications?kind=reports',
    owner_request: '/dashboard/applications?kind=owner-requests',
    photo: '/dashboard/applications?kind=photos',
    video: '/dashboard/applications?kind=photos',
    owner_event: '/dashboard/applications?kind=owner-events',
    message: '/dashboard/applications?kind=messages',
    renewal: '/dashboard/applications?kind=renewals',
    place_application: '/dashboard/applications?kind=subs',
    monetize: '/dashboard/applications?kind=monetize',
    lister_application: '/dashboard/applications?kind=mp',
    host_papers: '/dashboard/applications?kind=lister-documents',
    scan_request: '/dashboard/applications?kind=scan-requests',
    trip_report: '/dashboard/applications?kind=trip-reports',
    trip: '/dashboard/marketplace',
  };

  it('should open every kind on its page in Applications (trips on the Marketplace)', () => {
    for (const kind of NOTIFICATION_KINDS) expect(notificationHref(row(kind))).toBe(hrefs[kind]);
  });

  it('should cover every kind exactly once', () => {
    expect(NOTIFICATION_KINDS).toHaveLength(15);
    expect(new Set(NOTIFICATION_KINDS)).toEqual(new Set(Object.keys(hrefs) as Notification['kind'][]));
  });
});

describe('notificationText', () => {
  it('should name the place a correction is for, the English name on English pages', () => {
    const n = row('correction', { placeName: 'كافيه النيل', placeNameEn: 'Nile Café' });
    expect(notificationText(n, 'en')).toBe('New correction for Nile Café');
    expect(notificationText(n, 'ar')).toBe('تصحيح جديد لمكان كافيه النيل');
    // No place at all: the line still says who it is about, never a blank.
    expect(notificationText(row('correction'), 'en')).toBe('New correction for a place');
    expect(notificationText(row('correction'), 'ar')).toBe('تصحيح جديد لمكان بدون اسم');
  });

  it('should name who a message is from, with a fallback when the backend sent nobody', () => {
    const n = row('message', { who: 'محمود' });
    expect(notificationText(n, 'en')).toBe('Message from محمود');
    expect(notificationText(n, 'ar')).toBe('رسالة من محمود');
    expect(notificationText(row('message'), 'en')).toBe('Message from someone');
    expect(notificationText(row('message'), 'ar')).toBe('رسالة من حد');
  });

  it('should say who asked to monetize in both languages', () => {
    const n = row('monetize', { who: 'Sara' });
    expect(notificationText(n, 'en')).toBe('Sara asked to monetize');
    expect(notificationText(n, 'ar')).toBe('Sara طلب يكسب معانا');
  });
});
