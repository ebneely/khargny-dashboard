import { describe, expect, it } from 'vitest';
import { cairoIso, cairoLocal } from './cairo-time';

describe('cairoIso', () => {
  it('uses +02:00 in winter', () => expect(cairoIso('2026-12-05T20:00')).toBe('2026-12-05T20:00:00+02:00'));
  it('uses +03:00 in summer time', () => expect(cairoIso('2026-07-15T20:00')).toBe('2026-07-15T20:00:00+03:00'));
  it('round-trips through cairoLocal', () => {
    expect(cairoLocal(cairoIso('2026-07-15T20:30'))).toBe('2026-07-15T20:30');
    expect(cairoLocal(cairoIso('2026-12-05T00:00'))).toBe('2026-12-05T00:00');
  });
});
