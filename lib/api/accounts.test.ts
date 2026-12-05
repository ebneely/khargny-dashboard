import { describe, expect, it, vi } from 'vitest';

const remove = vi.fn(async () => ({ id: 'sub 1' }));
vi.mock('./admin-client', () => ({ adminApi: { delete: (...args: unknown[]) => remove(...(args as [])) } }));
import { SECTIONS } from '../dashboard-sections';
import { accountError, accountsApi, mergeAccountsList, type AccountRow, type OwnerWithoutSignIn } from './accounts';

const account = (id: string, name: string, deletedAt: string | null = null): AccountRow => ({
  id, name, email: `${id}@x.com`, phone: '+201000000000', createdAt: '2026-12-01', canListTrips: false, canListPlace: false,
  devices: 0, lastSeenAt: null, saved: 0, bannedAt: null, banReason: null, deletedAt,
});
const owner = (id: string, name: string, phone: string, email: string | null = null): OwnerWithoutSignIn => ({ id, name, phone, email, status: 'active', placesCount: 2 });

describe('accounts', () => {
  it('should name a refused decision in both languages and fall back calmly', () => {
    expect(accountError({ code: 'REQUEST_DECIDED' }, 'en')).toContain('already decided');
    expect(accountError({ code: 'NOTHING_TO_ENABLE' }, 'ar')).toContain('اختار');
    expect(accountError({ code: 'X' }, 'en')).toBe('Something went wrong. Try again.');
  });
  it('should name the edit, ban and delete refusals in both languages', () => {
    expect(accountError({ code: 'EMAIL_TAKEN' }, 'en')).toBe('This email is used by another account.');
    expect(accountError({ code: 'ACCOUNT_HAS_ACTIVE_TRIPS' }, 'en')).toBe('Something went wrong. Try again.');
    expect(accountError({ code: 'ACCOUNT_HAS_ACTIVE_TRIPS' }, 'ar')).toBe('حصلت مشكلة. جرّب تاني.');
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

describe('one Accounts list', () => {
  const owners = [owner('o1', 'Nour Cafe', '+20 100 123 4567', 'nour@cafe.com'), owner('o2', 'Sea View', '+201099998888')];
  it('should hide deleted accounts and count only visible rows', () => {
    const merged = mergeAccountsList({ items: [account('a1', 'Mona'), account('a2', 'Deleted user', '2026-12-01'), account('a3', 'Ali')], total: 60 }, owners, '');
    expect(merged.accounts.map((row) => row.id)).toEqual(['a1', 'a3']);
    expect(merged.total).toBe(59);
    expect(merged.owners.map((row) => row.id)).toEqual(['o1', 'o2']);
  });
  it('should never report fewer than the rows it shows', () => {
    expect(mergeAccountsList({ items: [account('a1', 'Mona'), account('a2', 'x', '2026-12-01')], total: 2 }, [], '').total).toBe(1);
    expect(mergeAccountsList(null, owners, '')).toEqual({ accounts: [], total: 0, owners });
  });
  it('should filter owners by name, email or phone with the same query', () => {
    expect(mergeAccountsList(null, owners, ' nour ').owners.map((row) => row.id)).toEqual(['o1']);
    expect(mergeAccountsList(null, owners, 'CAFE.COM').owners.map((row) => row.id)).toEqual(['o1']);
    expect(mergeAccountsList(null, owners, '1001234567').owners.map((row) => row.id)).toEqual(['o1']);
    expect(mergeAccountsList(null, owners, '0109999').owners.map((row) => row.id)).toEqual(['o2']);
    expect(mergeAccountsList(null, owners, 'nobody').owners).toEqual([]);
  });
  it('should delete an owner through DELETE /v1/admin/subscribers/:id', async () => {
    await expect(accountsApi.removeOwner('sub 1')).resolves.toEqual({ id: 'sub 1' });
    expect(remove).toHaveBeenCalledWith('/v1/admin/subscribers/sub%201');
  });
});
