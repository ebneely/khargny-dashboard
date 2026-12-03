import { adminApi } from '@/lib/api/admin-client';
import type { QueueView } from '@/lib/queue-view';

export type EventStatus = 'draft' | 'pending' | 'published' | 'rejected' | 'cancelled';
export type EventScope = 'upcoming' | 'past' | 'cancelled';

export interface PlaceEvent {
  id: string;
  placeId: string;
  titleAr: string;
  titleEn: string | null;
  description: string | null;
  startsAt: string;
  endsAt: string;
  imageId: string | null;
  imageUrl: string | null;
  /** EGP such as "150.00"; null is free. */
  price: string | null;
  bookingUrl: string | null;
  bookingPhone: string | null;
  status: EventStatus;
  createdByKind: 'admin' | 'owner';
  reviewedAt: string | null;
  rejectReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QueueEvent extends PlaceEvent { placeName: string; placeNameEn: string | null; ownerName: string | null }
export interface EventQueuePage { items: QueueEvent[]; nextCursor: string | null }

export interface EventBody {
  titleAr: string;
  /** Mandatory now (row 7): the backend refuses a missing English title or description. */
  titleEn: string;
  description: string;
  startsAt: string;
  endsAt: string;
  imageId: string | null;
  price: string | null;
  bookingUrl: string | null;
  bookingPhone: string | null;
}

const base = (placeId: string) => `/v1/admin/places/${placeId}/events`;

export const loadPlaceEvents = (placeId: string, scope: EventScope) => adminApi.get<PlaceEvent[]>(base(placeId), { scope });
export const createPlaceEvent = (placeId: string, body: EventBody) => adminApi.post<PlaceEvent>(base(placeId), body);
export const updatePlaceEvent = (placeId: string, eventId: string, body: Partial<EventBody>) => adminApi.patch<PlaceEvent>(`${base(placeId)}/${eventId}`, body);
export const cancelPlaceEvent = (placeId: string, eventId: string) => adminApi.delete(`${base(placeId)}/${eventId}`);

export const loadEventQueue = (cursor?: string | null, view?: QueueView) => adminApi.get<EventQueuePage>('/v1/admin/events', view ? { view, cursor } : { status: 'pending', cursor });
export const approveEvent = (eventId: string) => adminApi.post(`/v1/admin/events/${eventId}/approve`);
export const rejectEvent = (eventId: string, reason: string) => adminApi.post(`/v1/admin/events/${eventId}/reject`, { reason });
