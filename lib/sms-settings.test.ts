import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SMS_TEST_PHONES_MAX, smsAddTestPhone, smsCapError, smsFormOf, smsLimitError, smsLoginAfterSave, smsSaveBody, smsSecretLine, smsTestPhone, smsUrlError, smsWithDraftPhone, type SmsCredentials, type SmsSettings } from './sms-settings';
import { smsSettingsCopy } from './sms-settings-copy';

const none = { set: false, source: null, changedAt: null } as const;
const saved: SmsSettings = {
  enabled: true,
  configured: true,
  canSaveSecrets: true,
  gatewayUrl: 'https://api.sms-gate.app/3rdparty/v1',
  gatewayUrlSource: 'default',
  encrypt: true,
  simSlot: 'auto',
  dailyCap: 300,
  sentToday: 12,
  username: { set: true, source: 'dashboard', changedAt: '2026-12-02T10:00:00.000Z' },
  password: { set: true, source: 'env', changedAt: null },
  passphrase: none,
};

const login: SmsCredentials = {
  username: { value: 'dash-user', source: 'dashboard' },
  password: { value: 'env-pass', source: 'env' },
  passphrase: null,
};

describe('SMS settings form', () => {
  it('should start with empty secret fields when the login was not read (admin, viewer)', () => {
    expect(smsFormOf(saved)).toMatchObject({ username: '', password: '', passphrase: '' });
  });

  it('should hold the saved login for a super admin, empty where nothing is set', () => {
    expect(smsFormOf(saved, login)).toMatchObject({ username: 'dash-user', password: 'env-pass', passphrase: '' });
  });

  it('should send no secret when the shown login is left as it is, and only the one that changed', () => {
    expect(smsSaveBody(smsFormOf(saved, login), saved, login)).toEqual({});
    expect(smsSaveBody({ ...smsFormOf(saved, login), password: 'new-pass' }, saved, login)).toEqual({ password: 'new-pass' });
    expect(smsSaveBody({ ...smsFormOf(saved, login), passphrase: 'pp' }, saved, login)).toEqual({ passphrase: 'pp' });
    // an emptied field keeps what is saved: the backend reads '' as unchanged, so it is not sent at all
    expect(smsSaveBody({ ...smsFormOf(saved, login), username: '' }, saved, login)).toEqual({});
  });

  it('should take what was just saved as the shown login, without reading it back', () => {
    expect(smsLoginAfterSave(login, { password: 'new-pass', simSlot: 2 })).toEqual({ ...login, password: { value: 'new-pass', source: 'dashboard' } });
    expect(smsLoginAfterSave(null, { password: 'new-pass' })).toBeNull();
  });

  it('should show an address from the server configuration as empty, and a saved one as typed', () => {
    expect(smsFormOf(saved).gatewayUrl).toBe('');
    expect(smsFormOf({ ...saved, gatewayUrl: 'https://sms.example.com/api/3rdparty/v1', gatewayUrlSource: 'dashboard' }).gatewayUrl).toBe('https://sms.example.com/api/3rdparty/v1');
  });

  it('should send nothing when nothing changed', () => {
    expect(smsSaveBody(smsFormOf(saved), saved)).toEqual({});
  });

  it('should send only what changed, and a secret only when one was typed', () => {
    const form = { ...smsFormOf(saved), simSlot: 2 as const, password: 'new-pass' };
    expect(smsSaveBody(form, saved)).toEqual({ simSlot: 2, password: 'new-pass' });
    expect(smsSaveBody({ ...smsFormOf(saved), enabled: false, encrypt: false, dailyCap: '50', gatewayUrl: ' https://sms.example.com/api/3rdparty/v1 ' }, saved)).toEqual({
      enabled: false,
      encrypt: false,
      dailyCap: 50,
      gatewayUrl: 'https://sms.example.com/api/3rdparty/v1',
    });
  });

  it('should clear a saved address by sending it empty', () => {
    const own = { ...saved, gatewayUrl: 'https://sms.example.com/api/3rdparty/v1', gatewayUrlSource: 'dashboard' as const };
    expect(smsSaveBody({ ...smsFormOf(own), gatewayUrl: '' }, own)).toEqual({ gatewayUrl: '' });
  });

  it('should accept a daily limit from 0 to 100000 only', () => {
    for (const ok of ['0', '300', '100000']) expect(smsCapError(ok), ok).toBe(false);
    for (const bad of ['', '-1', '1.5', '100001', 'abc', '٣٠٠']) expect(smsCapError(bad), bad).toBe(true);
  });

  it('should accept an http(s) address without a login, or none', () => {
    for (const ok of ['', 'https://sms.example.com/api/3rdparty/v1', 'http://10.0.0.5:3000/api/3rdparty/v1']) expect(smsUrlError(ok), ok).toBe(false);
    for (const bad of ['sms.example.com', 'ftp://sms.example.com', 'https://user:pass@sms.example.com/x', 'https://sms.example.com/x?a=1']) expect(smsUrlError(bad), bad).toBe(true);
  });

  // b46: the Test SMS API switch
  it('should take testApiEnabled from the saved settings, false when the backend sends none', () => {
    expect(smsFormOf(saved).testApiEnabled).toBe(false);
    expect(smsFormOf({ ...saved, testApiEnabled: true }).testApiEnabled).toBe(true);
  });

  it('should send testApiEnabled only when it changed and the backend returned the field', () => {
    const on = { ...saved, testApiEnabled: true };
    expect(smsSaveBody(smsFormOf(on), on)).toEqual({});
    expect(smsSaveBody({ ...smsFormOf(on), testApiEnabled: false }, on)).toEqual({ testApiEnabled: false });
    const off = { ...saved, testApiEnabled: false };
    expect(smsSaveBody({ ...smsFormOf(off), testApiEnabled: true }, off)).toEqual({ testApiEnabled: true });
    // older backend: no field saved, so never sent even if the form says on
    expect(smsSaveBody({ ...smsFormOf(saved), testApiEnabled: true }, saved)).toEqual({});
  });

  // b45 #12: the limits and test phones
  it('should fill the limits from the saved settings, or the backend defaults when an older backend sends none', () => {
    expect(smsFormOf(saved)).toMatchObject({ resendWaitSeconds: '60', codesPerHourPhone: '5', codesPerHourIp: '10', confirmWaitSeconds: '4', testPhones: [] });
    const own = { ...saved, resendWaitSeconds: 0, codesPerHourPhone: 20, codesPerHourIp: 50, confirmWaitSeconds: 5, testPhones: ['+201012345678'] };
    expect(smsFormOf(own)).toMatchObject({ resendWaitSeconds: '0', codesPerHourPhone: '20', codesPerHourIp: '50', confirmWaitSeconds: '5', testPhones: ['+201012345678'] });
    expect(smsSaveBody(smsFormOf(own), own)).toEqual({});
  });

  it('should send only the changed limits as numbers, and the whole test-phone list only when it changed', () => {
    const own = { ...saved, resendWaitSeconds: 60, codesPerHourPhone: 5, codesPerHourIp: 10, confirmWaitSeconds: 4, testPhones: ['+201012345678'] };
    expect(smsSaveBody({ ...smsFormOf(own), resendWaitSeconds: '0', confirmWaitSeconds: '6' }, own)).toEqual({ resendWaitSeconds: 0, confirmWaitSeconds: 6 });
    expect(smsSaveBody({ ...smsFormOf(own), codesPerHourIp: '1000' }, own)).toEqual({ codesPerHourIp: 1000 });
    expect(smsSaveBody({ ...smsFormOf(own), testPhones: ['+201012345678', '+201112345678'] }, own)).toEqual({ testPhones: ['+201012345678', '+201112345678'] });
    expect(smsSaveBody({ ...smsFormOf(own), testPhones: [] }, own)).toEqual({ testPhones: [] });
  });

  it('should send nothing when a number is only written differently (060 is 60)', () => {
    expect(smsSaveBody({ ...smsFormOf(saved), resendWaitSeconds: '060', dailyCap: ` 0${saved.dailyCap} ` }, saved)).toEqual({});
  });

  it('should add a phone left in the add box on save, keep a duplicate as it is, and refuse a bad one', () => {
    const form = { ...smsFormOf(saved), testPhones: ['+201012345678'] };
    expect(smsWithDraftPhone(form, '  ')).toEqual({ form });
    expect(smsWithDraftPhone(form, '011 1234 5678')).toEqual({ form: { ...form, testPhones: ['+201012345678', '+201112345678'] } });
    expect(smsWithDraftPhone(form, '01012345678')).toEqual({ form });
    expect(smsWithDraftPhone(form, '123')).toEqual({ problem: 'invalid' });
    const full = { ...form, testPhones: Array.from({ length: SMS_TEST_PHONES_MAX }, (_, index) => `+2010123456${String(index).padStart(2, '0')}`) };
    expect(smsWithDraftPhone(full, '01112345678')).toEqual({ problem: 'full' });
  });

  it('should accept each limit only inside the backend range', () => {
    for (const [key, ok, bad] of [
      ['resendWaitSeconds', ['0', '60', '600'], ['-1', '601', '1.5', '', 'x']],
      ['codesPerHourPhone', ['1', '100'], ['0', '101']],
      ['codesPerHourIp', ['1', '1000'], ['0', '1001']],
      ['confirmWaitSeconds', ['0', '6'], ['7', '-1']],
    ] as const) {
      for (const value of ok) expect(smsLimitError(key, value), `${key}=${value}`).toBe(false);
      for (const value of bad) expect(smsLimitError(key, value), `${key}=${value}`).toBe(true);
    }
  });

  it('should read a test phone the way the backend does', () => {
    for (const typed of ['01012345678', '010 1234 5678', '+201012345678', '00201012345678', '201012345678', '1012345678', '٠١٠١٢٣٤٥٦٧٨']) expect(smsTestPhone(typed), typed).toBe('+201012345678');
    expect(smsTestPhone('+971501234567')).toBe('+971501234567');
    for (const bad of ['', '0101234567', '01312345678', '+20123', '+0123456789', '971501234567', 'abc']) expect(smsTestPhone(bad), bad).toBeNull();
  });

  it('should add a test phone once, refuse a bad one, and stop at 20', () => {
    expect(smsAddTestPhone([], '010 1234 5678')).toEqual({ list: ['+201012345678'] });
    expect(smsAddTestPhone(['+201012345678'], '01012345678')).toEqual({ problem: 'duplicate' });
    expect(smsAddTestPhone([], '123')).toEqual({ problem: 'invalid' });
    const full = Array.from({ length: SMS_TEST_PHONES_MAX }, (_, index) => `+2010123456${String(index).padStart(2, '0')}`);
    expect(smsAddTestPhone(full, '01112345678')).toEqual({ problem: 'full' });
  });

  it('should say where each secret stands without ever holding its value', () => {
    expect(smsSecretLine(none)).toEqual({ text: 'Not set yet', date: null });
    expect(smsSecretLine(saved.password)).toEqual({ text: 'Set on the server. Type here to replace it.', date: null });
    expect(smsSecretLine(saved.username)).toEqual({ text: 'Set. Last changed {date}. Leave empty to keep it.', date: '2026-12-02T10:00:00.000Z' });
  });

  it('should say where a shown secret comes from', () => {
    expect(smsSecretLine(none, true)).toEqual({ text: 'Not set yet', date: null });
    expect(smsSecretLine(saved.password, true)).toEqual({ text: 'From the server settings. Change it to save your own here.', date: null });
    expect(smsSecretLine(saved.username, true)).toEqual({ text: 'Saved here. Last changed {date}.', date: '2026-12-02T10:00:00.000Z' });
  });
});

describe('SMS settings copy', () => {
  const page = readFileSync(join(__dirname, '..', 'components', 'admin', 'sms-settings-page.tsx'), 'utf8');
  const used = [...page.matchAll(/copy\(\s*'((?:[^'\\]|\\.)*)'\s*[,)]/g), ...page.matchAll(/label: '([^']+)'/g)].map((match) => match[1].replace(/\\u2019/g, '’').replace(/\\'/g, "'"));

  it('should have Arabic for every sentence the page shows', () => {
    expect(used.length).toBeGreaterThan(40);
    // these four are the dashboard's own shared words, translated in its other copy files
    const shared = ['On', 'Off', 'Read only', 'Try again', 'seconds'];
    for (const text of [...used, 'Not set yet', 'Set on the server. Type here to replace it.', 'Set. Last changed {date}. Leave empty to keep it.', 'From the server settings. Change it to save your own here.', 'Saved here. Last changed {date}.', 'Show {field}', 'Hide {field}', 'Sending…', 'Send test SMS',
      // b45 #12: units, help and phone problems held in constants
      'per hour', 'Seconds before the same number can ask for a new code.', 'Most codes one number can get in an hour.', 'Most codes one device or internet connection can ask for in an hour.', 'How long a send waits for your SMS phone to confirm. 0 = don’t wait.',
      'Enter an Egyptian mobile like 01012345678, or a number with + and its country code.', 'This number is already in the list.', 'Up to 20 test phones. Remove one first.']) {
      if (shared.includes(text)) continue;
      expect(smsSettingsCopy[text], text).toMatch(/[؀-ۿ]/);
    }
  });

  it('should keep western digits and the same placeholders in Arabic', () => {
    for (const [english, arabic] of Object.entries(smsSettingsCopy)) {
      expect(arabic, english).not.toMatch(/[٠-٩۰-۹]/);
      expect((arabic.match(/\{\w+\}/g) ?? []).sort(), english).toEqual((english.match(/\{\w+\}/g) ?? []).sort());
    }
  });
});
