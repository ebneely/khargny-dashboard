import { describe, expect, it, vi } from 'vitest';

// The pure copy helper is under test; the HTTP client (and its '@/' imports) is not needed.
vi.mock('./admin-client', () => ({ adminApi: {} }));
import { SECTIONS } from '../dashboard-sections';
import { applicationError } from './applications';

describe('applicationError', () => {
  it('should name a phone collision in plain words, in both languages', () => {
    expect(applicationError({ code: 'PHONE_TAKEN' }, 'en')).toBe('This phone already has a subscriber account. Link the user to that subscriber instead.');
    expect(applicationError({ code: 'PHONE_TAKEN' }, 'ar')).toContain('اربط المستخدم');
  });

  it('should fall back to a calm line for a code it does not know', () => {
    expect(applicationError({ code: 'SOMETHING_NEW' }, 'en')).toBe('Something went wrong. Try again.');
    expect(applicationError(null, 'ar')).toBe('حصلت مشكلة. جرّب تاني.');
  });
});

describe('top panel', () => {
  it('should list Applications once, after the Marketplace', () => {
    const labels = SECTIONS.map((section) => section.label);
    expect(labels.filter((label) => label === 'Applications')).toHaveLength(1);
    expect(labels.indexOf('Applications')).toBe(labels.indexOf('Marketplace') + 1);
  });
});
