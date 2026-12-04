import type { CSSProperties } from 'react';

/**
 * Row 11: a photo's display frame, `focus: {x, y, zoom} | null` (x, y in 0..1 = the point kept at the
 * centre of every crop; zoom 1..3). Not a crop: the file is untouched.
 */
export type PhotoFocus = { x: number; y: number; zoom: number } | null;

/**
 * w59-frame-ui-spec.md section 1 (web): `object-fit: cover; object-position: x% y%` plus
 * `transform: scale(zoom); transform-origin: x% y%` on the img inside an overflow-hidden box.
 * No focus -> no style at all (exactly today's rendering). Zoom 1 -> no transform.
 */
export function frameStyle(focus: PhotoFocus | undefined): CSSProperties | undefined {
  if (!focus) return undefined;
  const point = `${round(focus.x * 100)}% ${round(focus.y * 100)}%`;
  return focus.zoom > 1
    ? { objectFit: 'cover', objectPosition: point, transform: `scale(${round(focus.zoom)})`, transformOrigin: point }
    : { objectFit: 'cover', objectPosition: point };
}

const round = (value: number) => Math.round(value * 100) / 100;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The PATCH body: all three numbers, or `{frame: null}` to reset (backend media/photo-frame.ts). */
export function frameBody(focus: PhotoFocus): { focusX: number; focusY: number; zoom: number } | { frame: null } {
  if (!focus) return { frame: null };
  const three = (value: number) => Math.round(value * 1000) / 1000;
  return { focusX: three(clamp(focus.x, 0, 1)), focusY: three(clamp(focus.y, 0, 1)), zoom: three(clamp(focus.zoom, 1, 3)) };
}

/**
 * Dragging the photo by (dx, dy) px inside a box of (width, height) px moves the focal point the other
 * way: the photo follows the finger. Zoomed in, the same drag moves the point less.
 */
export function dragFocus(focus: NonNullable<PhotoFocus>, dx: number, dy: number, width: number, height: number): NonNullable<PhotoFocus> {
  return {
    x: clamp(focus.x - dx / Math.max(1, width) / focus.zoom, 0, 1),
    y: clamp(focus.y - dy / Math.max(1, height) / focus.zoom, 0, 1),
    zoom: focus.zoom,
  };
}

export const CENTRE: NonNullable<PhotoFocus> = { x: 0.5, y: 0.5, zoom: 1 };
export const clampZoom = (zoom: number) => clamp(zoom, 1, 3);
