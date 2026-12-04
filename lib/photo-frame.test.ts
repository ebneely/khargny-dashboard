import { describe, expect, it } from 'vitest';
import { dragFocus, frameBody, frameStyle } from './photo-frame';

describe('frameStyle (w59-frame-ui-spec.md section 1)', () => {
  it('should leave a photo with no frame exactly as today', () => {
    expect(frameStyle(null)).toBeUndefined();
    expect(frameStyle(undefined)).toBeUndefined();
  });

  it('should centre with no scale at (0.5, 0.5, 1)', () => {
    expect(frameStyle({ x: 0.5, y: 0.5, zoom: 1 })).toEqual({ objectFit: 'cover', objectPosition: '50% 50%' });
  });

  it('should keep the top-left inside at (0, 0, 2)', () => {
    expect(frameStyle({ x: 0, y: 0, zoom: 2 })).toEqual({ objectFit: 'cover', objectPosition: '0% 0%', transform: 'scale(2)', transformOrigin: '0% 0%' });
  });
});

describe('frameBody', () => {
  it('should send all three numbers, or {frame: null} to reset', () => {
    expect(frameBody(null)).toEqual({ frame: null });
    expect(frameBody({ x: 0.12345, y: 1.2, zoom: 3.5 })).toEqual({ focusX: 0.123, focusY: 1, zoom: 3 });
  });
});

describe('dragFocus', () => {
  it('should move the focal point against the drag, less when zoomed, inside 0..1', () => {
    expect(dragFocus({ x: 0.5, y: 0.5, zoom: 1 }, 100, -50, 400, 300)).toEqual({ x: 0.25, y: 0.5 + 50 / 300, zoom: 1 });
    expect(dragFocus({ x: 0.5, y: 0.5, zoom: 2 }, 100, 0, 400, 300).x).toBeCloseTo(0.375);
    expect(dragFocus({ x: 0.1, y: 0.9, zoom: 1 }, 400, -400, 400, 300)).toEqual({ x: 0, y: 1, zoom: 1 });
  });
});
