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
  it('should name the edit, ban and delete refusals in both languages', () => {
    expect(accountError({ code: 'EMAIL_TAKEN' }, 'en')).toBe('This email is used by another account.');
    expect(accountError({ code: 'ACCOUNT_HAS_ACTIVE_TRIPS' }, 'en')).toBe('They have an upcoming trip. Cancel or finish it first.');
    expect(accountError({ code: 'ACCOUNT_HAS_ACTIVE_TRIPS' }, 'ar')).toBe('عنده رحلة جاية. ألغِها أو خلّيها تخلص الأول.');
    expect(accountError({ code: 'NOTHING_TO_CHANGE' }, 'ar')).toContain('عدّل');
    expect(accountError({ code: 'PLACE_ALREADY_OWNED' }, 'en')).toContain('Unlink that owner first.');
    expect(accountError({ code: 'USER_ALREADY_LINKED' }, 'en')).toContain('already linked');
    expect(accountError({ code: 'ACCOUNT_BANNED' }, 'ar')).toContain('ألغِ الحظر');
    expect(accountError({ code: 'ACCOUNT_DELETED' }, 'en')).toBe('This account was deleted.');
  });
  it('should list Accounts once, right after Applications', () => {
    const labels = SECTIONS.map((section) => section.label);
    expect(labels.indexOf('Accounts')).toBe(labels.indexOf('Applications') + 1);
  });
});
