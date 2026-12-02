import { AdminApiError } from '@/lib/api/admin-client';
import { API_BASE_URL } from '@/lib/config';

/** The video value the API returns everywhere (row 263 contract). */
export interface VideoValue { type: 'video'; url: string; posterUrl: string }

export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;
export const VIDEO_MAX_SECONDS = 60;

const MESSAGES: Record<string, [string, string]> = {
  VIDEO_REQUIRED: ['Choose a video first.', 'اختار فيديو الأول.'],
  INVALID_VIDEO: ['This is not a valid MP4 or MOV video.', 'الملف ده مش فيديو MP4 أو MOV سليم.'],
  VIDEO_TOO_LONG: ['The video is longer than 60 seconds.', 'الفيديو أطول من 60 ثانية.'],
  VIDEO_TOO_LARGE: ['The video is larger than 100 MB.', 'الفيديو أكبر من 100 ميجا.'],
  POSTER_REQUIRED: ['The video needs a poster picture.', 'الفيديو محتاج صورة غلاف.'],
  INVALID_POSTER: ['The poster picture is not valid.', 'صورة الغلاف مش سليمة.'],
  VIDEO_ALREADY_REVIEWED: ['This video was already reviewed.', 'الفيديو ده اتراجع قبل كده.'],
};

/** The message for an upload or review failure, by its API code, in the dashboard language. */
export function videoError(error: unknown, lang: 'en' | 'ar'): string {
  const code = error instanceof AdminApiError ? error.code : error instanceof Error ? error.message : '';
  const known = MESSAGES[code];
  if (known) return known[lang === 'ar' ? 1 : 0];
  return lang === 'ar' ? 'تعذر رفع الفيديو. حاول تاني.' : 'Could not upload the video. Try again.';
}

/** Media urls from the API may be relative to the API host. */
export const mediaSrc = (url: string) => (/^https?:/.test(url) ? url : `${API_BASE_URL}${url}`);

/**
 * Checks size and length in the browser, then draws the first frame to a WebP (JPEG if unsupported).
 * Throws the API's own codes (VIDEO_TOO_LARGE, VIDEO_TOO_LONG, INVALID_VIDEO) so videoError words them.
 */
export async function prepareVideo(file: File): Promise<{ video: File; poster: Blob }> {
  if (file.size > VIDEO_MAX_BYTES) throw new Error('VIDEO_TOO_LARGE');
  const url = URL.createObjectURL(file);
  try {
    const el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto'; el.src = url;
    await new Promise<void>((resolve, reject) => {
      el.onloadeddata = () => resolve();
      el.onerror = () => reject(new Error('INVALID_VIDEO'));
    });
    if (el.duration > VIDEO_MAX_SECONDS) throw new Error('VIDEO_TOO_LONG');
    // A frame slightly in lets a black first frame be skipped on most clips.
    el.currentTime = Math.min(0.1, el.duration / 2 || 0);
    await new Promise<void>((resolve) => { el.onseeked = () => resolve(); setTimeout(resolve, 1500); });
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth; canvas.height = el.videoHeight;
    canvas.getContext('2d')?.drawImage(el, 0, 0);
    const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
    const poster = (await toBlob('image/webp')) ?? (await toBlob('image/jpeg'));
    if (!poster || !canvas.width) throw new Error('INVALID_VIDEO');
    return { video: file, poster };
  } finally { URL.revokeObjectURL(url); }
}

/** The multipart body every video upload sends: file + poster, plus any extra fields. */
export async function videoForm(file: File, extra: Record<string, string> = {}): Promise<FormData> {
  const { video, poster } = await prepareVideo(file);
  const form = new FormData();
  form.append('file', video);
  form.append('poster', poster, poster.type === 'image/jpeg' ? 'poster.jpg' : 'poster.webp');
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return form;
}
