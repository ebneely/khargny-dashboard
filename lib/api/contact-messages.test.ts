import { describe, expect, it, vi } from 'vitest';

vi.mock('./admin-client', () => ({ adminApi: {} }));
import { whatsappLink } from './contact-messages';

describe('whatsappLink', () => {
  it('should add 20 to an Egyptian mobile typed as 01…', () => {
    expect(whatsappLink('0100 000 0000')).toBe('https://wa.me/201000000000');
  });
  it('should keep an international number, digits only', () => {
    expect(whatsappLink('+20 (100) 000-0000')).toBe('https://wa.me/201000000000');
    expect(whatsappLink('+971501234567')).toBe('https://wa.me/971501234567');
  });
});
