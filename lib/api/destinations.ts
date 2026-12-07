import { adminApi } from './admin-client';

/** A famous place trips go to: trip managers pick the trip's destination from this list. */
export interface Destination {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  mapsUrl: string | null;
  cityId: string | null;
  active: boolean;
  sortOrder: number;
  tripCount: number;
}

/** The server reads lat/lng from the Maps link unless they are sent. */
export type DestinationInput = Partial<Pick<Destination, 'nameEn' | 'nameAr' | 'lat' | 'lng' | 'cityId' | 'active'> & { mapsUrl: string }>;

export const destinationsApi = {
  list: () => adminApi.get<Destination[]>('/v1/admin/destinations'),
  create: (body: DestinationInput) => adminApi.post<Destination>('/v1/admin/destinations', body),
  update: (id: string, body: DestinationInput) => adminApi.patch<Destination>(`/v1/admin/destinations/${id}`, body),
  remove: (id: string) => adminApi.delete<{ id: string }>(`/v1/admin/destinations/${id}`),
};
