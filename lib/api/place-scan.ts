import { adminApi } from './admin-client';

/**
 * W67 row 15: places ask for customer-QR scanning; the team grants or revokes it, and can switch a
 * place's offer off. Shapes from khargny-backend src/place-scan (place-scan.service.ts adminAccess,
 * adminAccessForPlace, decideAccess, publicOffers, adminOffOffer).
 */
export type PlaceScanStatus = 'requested' | 'granted' | 'revoked';

export interface PlaceScanRow {
  placeId: string;
  placeName: string;
  placeNameEn: string | null;
  placeSlug: string;
  status: PlaceScanStatus;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
}

export interface PlaceScanAccess {
  placeId: string;
  placeName: string;
  status: PlaceScanStatus | 'locked';
  requestedAt: string | null;
  decidedAt: string | null;
}

export interface PlaceOffer {
  id: string;
  titleAr: string;
  titleEn: string;
  kind: 'percent' | 'egp';
  value: number;
  startsAt: string;
  endsAt: string;
  eventId: string | null;
}

export const placeScanApi = {
  list: (status?: PlaceScanStatus) => adminApi.get<PlaceScanRow[]>('/v1/admin/place-scan-access', { status }),
  forPlace: (placeId: string) => adminApi.get<PlaceScanAccess>(`/v1/admin/place-scan-access/${placeId}`),
  grant: (placeId: string) => adminApi.post<{ status: PlaceScanStatus }>(`/v1/admin/place-scan-access/${placeId}/grant`),
  revoke: (placeId: string) => adminApi.post<{ status: PlaceScanStatus }>(`/v1/admin/place-scan-access/${placeId}/revoke`),
  /** The public list (active offers only, and only while the place is public). */
  offers: (slug: string) => adminApi.get<PlaceOffer[]>(`/v1/places/${encodeURIComponent(slug)}/offers`),
  offerOff: (offerId: string) => adminApi.post<{ id: string; status: string }>(`/v1/admin/place-offers/${offerId}/off`),
};
