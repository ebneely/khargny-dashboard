// Row 239: Settings → SMS sending. The backend's /v1/admin/sms never returns a secret, only whether each one
// is set, where it comes from and when it last changed. A super admin also reads the login itself from
// /v1/admin/sms/credentials (audited) so the form shows it; the form sends a secret only when it was changed.

export type SmsSecretState = { set: boolean; source: 'dashboard' | 'env' | null; changedAt: string | null };
export type SmsSimSlot = 'auto' | 1 | 2;
/** GET /v1/admin/sms/credentials, super admin only: the gateway login in clear, null where none is set. */
export type SmsCredentials = Record<'username' | 'password' | 'passphrase', { value: string; source: 'dashboard' | 'env' } | null>;

export interface SmsSettings {
  enabled: boolean;
  configured: boolean;
  canSaveSecrets: boolean;
  gatewayUrl: string;
  gatewayUrlSource: 'dashboard' | 'env' | 'default';
  encrypt: boolean;
  simSlot: SmsSimSlot;
  dailyCap: number;
  sentToday: number;
  username: SmsSecretState;
  password: SmsSecretState;
  passphrase: SmsSecretState;
  // b45 #12: the send throttling; optional so an older backend still loads (the defaults are its hard-coded values)
  resendWaitSeconds?: number;
  codesPerHourPhone?: number;
  codesPerHourIp?: number;
  confirmWaitSeconds?: number;
  testPhones?: string[];
  // b46: the app's /test SMS experiment switch; optional so an older backend still loads
  testApiEnabled?: boolean;
}

export type SmsLimitKey = 'resendWaitSeconds' | 'codesPerHourPhone' | 'codesPerHourIp' | 'confirmWaitSeconds';
/** The backend's ranges and defaults (sms-settings.service.ts LIMIT_RANGES / DEFAULT_SMS_LIMITS). */
export const SMS_LIMITS: Record<SmsLimitKey, { min: number; max: number; fallback: number }> = {
  resendWaitSeconds: { min: 0, max: 600, fallback: 60 },
  codesPerHourPhone: { min: 1, max: 100, fallback: 5 },
  codesPerHourIp: { min: 1, max: 1000, fallback: 10 },
  confirmWaitSeconds: { min: 0, max: 6, fallback: 4 },
};
const LIMIT_KEYS = Object.keys(SMS_LIMITS) as SmsLimitKey[];
export const SMS_TEST_PHONES_MAX = 20;

export interface SmsStatus {
  reachable: boolean;
  online: boolean;
  devices: { name: string; lastSeen: string | null; online: boolean; paired?: boolean }[];
}

/** What the form holds. The secret fields hold the saved login for a super admin, else start empty; empty means "keep what is saved". */
export interface SmsForm {
  enabled: boolean;
  gatewayUrl: string;
  encrypt: boolean;
  simSlot: SmsSimSlot;
  dailyCap: string;
  resendWaitSeconds: string;
  codesPerHourPhone: string;
  codesPerHourIp: string;
  confirmWaitSeconds: string;
  testPhones: string[];
  testApiEnabled: boolean;
  username: string;
  password: string;
  passphrase: string;
}

export const SMS_DAILY_CAP_MAX = 100_000;

export const smsFormOf = (saved: SmsSettings, login: SmsCredentials | null = null): SmsForm => ({
  enabled: saved.enabled,
  // an address that comes from the server's own configuration is shown as the placeholder, not as a typed value
  gatewayUrl: saved.gatewayUrlSource === 'dashboard' ? saved.gatewayUrl : '',
  encrypt: saved.encrypt,
  simSlot: saved.simSlot,
  dailyCap: String(saved.dailyCap),
  resendWaitSeconds: String(saved.resendWaitSeconds ?? SMS_LIMITS.resendWaitSeconds.fallback),
  codesPerHourPhone: String(saved.codesPerHourPhone ?? SMS_LIMITS.codesPerHourPhone.fallback),
  codesPerHourIp: String(saved.codesPerHourIp ?? SMS_LIMITS.codesPerHourIp.fallback),
  confirmWaitSeconds: String(saved.confirmWaitSeconds ?? SMS_LIMITS.confirmWaitSeconds.fallback),
  testPhones: [...(saved.testPhones ?? [])],
  testApiEnabled: saved.testApiEnabled ?? false,
  username: login?.username?.value ?? '',
  password: login?.password?.value ?? '',
  passphrase: login?.passphrase?.value ?? '',
});

export const smsCapError = (value: string) => !/^\d{1,6}$/.test(value.trim()) || Number(value) > SMS_DAILY_CAP_MAX;

/** A whole number inside the backend's range for that limit. */
export function smsLimitError(key: SmsLimitKey, value: string) {
  const { min, max } = SMS_LIMITS[key];
  return !/^\d{1,4}$/.test(value.trim()) || Number(value) < min || Number(value) > max;
}

/**
 * The backend's phone rule (subscriber-domain normalizePhone): an Egyptian mobile in any usual form
 * becomes +201XXXXXXXXX; any other country needs + and 8 to 15 digits. Null when it is not a phone.
 */
export function smsTestPhone(value: string): string | null {
  const compact = value
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\s().-]/g, '');
  if (compact.startsWith('+') && !compact.startsWith('+20')) return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
  const phone = /^1[0125]\d{8}$/.test(compact) ? `0${compact}` : compact.replace(/^(?:\+20|0020|20)/, '0');
  return /^01[0125]\d{8}$/.test(phone) ? `+20${phone.slice(1)}` : null;
}

export type SmsTestPhoneProblem = 'invalid' | 'duplicate' | 'full';
/** Adds a typed number to the list, or says why it cannot be added. */
export function smsAddTestPhone(list: string[], typed: string): { list: string[] } | { problem: SmsTestPhoneProblem } {
  const phone = smsTestPhone(typed);
  if (!phone) return { problem: 'invalid' };
  if (list.includes(phone)) return { problem: 'duplicate' };
  if (list.length >= SMS_TEST_PHONES_MAX) return { problem: 'full' };
  return { list: [...list, phone] };
}

/** On save, a number typed in the add box but not added yet joins the list (a duplicate is simply already there). */
export function smsWithDraftPhone(form: SmsForm, draft: string): { form: SmsForm } | { problem: SmsTestPhoneProblem } {
  if (!draft.trim()) return { form };
  const result = smsAddTestPhone(form.testPhones, draft);
  if ('problem' in result) return result.problem === 'duplicate' ? { form } : result;
  return { form: { ...form, testPhones: result.list } };
}

/** Empty is fine (the server default); otherwise a plain http(s) address without a login, query or fragment. */
export function smsUrlError(value: string) {
  const text = value.trim();
  if (!text) return false;
  try {
    const url = new URL(text);
    return !['http:', 'https:'].includes(url.protocol) || Boolean(url.username || url.password || url.search || url.hash);
  } catch {
    return true;
  }
}

/** The PUT body (the server saves only the fields sent): only what changed, and a secret only when it was changed. Never an empty secret, never the saved one again. */
export function smsSaveBody(form: SmsForm, saved: SmsSettings, login: SmsCredentials | null = null) {
  const was = smsFormOf(saved, login);
  const body: Record<string, unknown> = {};
  if (form.enabled !== was.enabled) body.enabled = form.enabled;
  if (form.encrypt !== was.encrypt) body.encrypt = form.encrypt;
  if (form.simSlot !== was.simSlot) body.simSlot = form.simSlot;
  if (form.gatewayUrl.trim() !== was.gatewayUrl) body.gatewayUrl = form.gatewayUrl.trim();
  if (Number(form.dailyCap) !== Number(was.dailyCap)) body.dailyCap = Number(form.dailyCap);
  for (const key of LIMIT_KEYS) if (Number(form[key]) !== Number(was[key])) body[key] = Number(form[key]);
  if (form.testPhones.join() !== was.testPhones.join()) body.testPhones = form.testPhones;
  if (saved.testApiEnabled !== undefined && form.testApiEnabled !== was.testApiEnabled) body.testApiEnabled = form.testApiEnabled;
  for (const key of ['username', 'password', 'passphrase'] as const) if (form[key] && form[key] !== was[key]) body[key] = form[key];
  return body;
}

/** The login after a save: each secret that was sent is now the one saved here. Null stays null (not a super admin). */
export function smsLoginAfterSave(login: SmsCredentials | null, body: Record<string, unknown>): SmsCredentials | null {
  if (!login) return null;
  const sent = (key: keyof SmsCredentials) => (typeof body[key] === 'string' ? { value: body[key] as string, source: 'dashboard' as const } : login[key]);
  return { username: sent('username'), password: sent('password'), passphrase: sent('passphrase') };
}

/** The one-line state under each secret field; `shown` = the field holds the saved value. `{date}` is filled by the page. */
export function smsSecretLine(state: SmsSecretState, shown = false): { text: string; date: string | null } {
  if (!state.set) return { text: 'Not set yet', date: null };
  if (shown && state.source === 'env') return { text: 'From the server settings. Change it to save your own here.', date: null };
  if (shown) return { text: 'Saved here. Last changed {date}.', date: state.changedAt };
  if (state.source === 'env') return { text: 'Set on the server. Type here to replace it.', date: null };
  return { text: 'Set. Last changed {date}. Leave empty to keep it.', date: state.changedAt };
}
