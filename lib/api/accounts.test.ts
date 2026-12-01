import { describe, expect, it, vi } from 'vitest';

vi.mock('./admin-client', () => ({ adminApi: {} }));
import { SECTIONS } from '../dashboard-sections';
import { accountError } from './accounts';

describe('accounts', () => {
  it('should name a refused decision in both languages and fall back calmly', () => {
    expect(accountError({ code: 'REQUEST_DECIDED' }, 'en')).toContain('already decided');
    expect(accountError({ code: 'NOTHING_TO_ENABLE' }, 'ar')).toContain('اختار');
    expect(accountError({ code: 'X' }, 'en')).toBe('Something went wrong. Try again.');
  });
  it('should list Accounts once, right after Applications', () => {
    const labels = SECTIONS.map((section) => section.label);
    expect(labels.indexOf('Accounts')).toBe(labels.indexOf('Applications') + 1);
  });
});
