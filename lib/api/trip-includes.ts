import { adminApi } from './admin-client';

/** One thing a trip can include (transport, a hotel, lunch): the catalogue listers tick from. */
export interface TripInclude {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  icon: string;
  sortOrder: number;
  active: boolean;
  tripCount: number;
  createdAt: string;
  updatedAt: string;
}

export type TripIncludeInput = Partial<Pick<TripInclude, 'nameEn' | 'nameAr' | 'icon' | 'active'>>;

export const tripIncludesApi = {
  list: () => adminApi.get<TripInclude[]>('/v1/admin/trip-includes'),
  create: (body: TripIncludeInput) => adminApi.post<TripInclude>('/v1/admin/trip-includes', body),
  update: (id: string, body: TripIncludeInput) => adminApi.patch<TripInclude>(`/v1/admin/trip-includes/${id}`, body),
  remove: (id: string) => adminApi.delete<{ id: string }>(`/v1/admin/trip-includes/${id}`),
  /** The full list of ids in the new order. */
  reorder: (ids: string[]) => adminApi.put<TripInclude[]>('/v1/admin/trip-includes/order', { ids }),
};
