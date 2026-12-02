import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { smsCapError, smsFormOf, smsLoginAfterSave, smsSaveBody, smsSecretLine, smsUrlError, type SmsCredentials, type SmsSettings } from './sms-settings';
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
    const shared = ['On', 'Off', 'Read only', 'Try again'];
    for (const text of [...used, 'Not set yet', 'Set on the server. Type here to replace it.', 'Set. Last changed {date}. Leave empty to keep it.', 'From the server settings. Change it to save your own here.', 'Saved here. Last changed {date}.', 'Show {field}', 'Hide {field}', 'Sending…', 'Send test SMS']) {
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
