import { describe, expect, it, vi } from 'vitest';

vi.mock('./admin-client', () => ({ adminApi: {} }));
import { couponError, couponValueText } from './coupons';

/** The shape AdminApiError carries from the backend envelope (lib/api/admin-client.ts): status, code, message. */
class AdminApiError extends Error {
  readonly code: string;
  constructor(readonly status: number, body: { error: { code: string; message: string } }) { super(body.error.message); this.code = body.error.code; }
}

// The backend's own codes and messages (khargny-backend src/coupons/coupons.service.ts validateCreate).
const refusal = (code: string, message: string) => new AdminApiError(400, { error: { code, message } });

describe('couponError', () => {
  it('should put each 400 code under its own field', () => {
    const cases: [AdminApiError, string][] = [
      [refusal('BAD_SCOPE', 'Scope is place, trip or any_place'), 'scope'],
      [new AdminApiError(404, { error: { code: 'PLACE_NOT_FOUND', message: 'Place not found' } }), 'scope'],
      [new AdminApiError(404, { error: { code: 'TRIP_NOT_FOUND', message: 'Trip not found' } }), 'scope'],
      [refusal('BAD_VALUE', 'A percent coupon needs a cap in EGP'), 'cap'],
      [refusal('BAD_VALUE', 'A cap is a whole EGP amount, for a percent coupon only'), 'cap'],
      [refusal('BAD_VALUE', 'Uses are 1 to 100'), 'uses'],
      [refusal('BAD_VALUE', 'A percent is 1 to 100'), 'value'],
      [refusal('BAD_VALUE', 'An EGP amount is 1 to 100000'), 'value'],
      [refusal('BAD_VALUE', 'A coupon is a percent or a fixed EGP amount'), 'value'],
      [refusal('BAD_DATES', 'Valid until must be after valid from, and in the future'), 'dates'],
      [refusal('BAD_TITLE', 'Both titles are needed (120 characters at most)'), 'title'],
      [refusal('BAD_MESSAGE', 'A message is 500 characters at most'), 'message'],
      [new AdminApiError(404, { error: { code: 'ACCOUNT_NOT_FOUND', message: 'No such account' } }), 'form'],
    ];
    expect(cases.map(([error]) => couponError(error).field)).toEqual(cases.map(([, field]) => field));
  });

  it('should fall back to one form-level line for anything unknown', () => {
    expect(couponError(new Error('Failed to fetch'))).toEqual({ field: 'form', en: 'Could not give the coupon. Try again.', ar: 'مقدرناش ندّي الكوبون. حاول تاني.' });
  });
});

describe('couponValueText', () => {
  it('should show a percent with its cap and a fixed amount in EGP', () => {
    expect(couponValueText({ valueKind: 'percent', value: 20, capEgp: 150 }, 'en')).toBe('20% · up to 150 EGP');
    expect(couponValueText({ valueKind: 'egp', value: 1500, capEgp: null }, 'en')).toBe('1,500 EGP');
    expect(couponValueText({ valueKind: 'percent', value: 10, capEgp: 200 }, 'ar')).toBe('10% · لحد 200 جنيه');
  });
});
