import { adminApi } from './admin-client';
import { frameBody, type PhotoFocus } from '@/lib/photo-frame';

/** Row 11: the team's frame routes (backend media/photo-frame.ts parsePhotoFrame: 400 BAD_FRAME, 422 on menu). */
export const framesApi = {
  placePhoto: (imageId: string, focus: PhotoFocus) => adminApi.patch<unknown>(`/v1/admin/media/image/${imageId}/frame`, frameBody(focus)),
  menuItem: (itemId: string, focus: PhotoFocus) => adminApi.patch<unknown>(`/v1/admin/menu/items/${itemId}/frame`, frameBody(focus)),
  cityCover: (cityId: string, focus: PhotoFocus) => adminApi.patch<unknown>(`/v1/admin/cities/${cityId}/image/frame`, frameBody(focus)),
};
