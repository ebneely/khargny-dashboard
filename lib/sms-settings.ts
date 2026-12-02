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
}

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
  username: login?.username?.value ?? '',
  password: login?.password?.value ?? '',
  passphrase: login?.passphrase?.value ?? '',
});

export const smsCapError = (value: string) => !/^\d{1,6}$/.test(value.trim()) || Number(value) > SMS_DAILY_CAP_MAX;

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

/** The PUT body: only what changed, and a secret only when it was changed. Never an empty secret, never the saved one again. */
export function smsSaveBody(form: SmsForm, saved: SmsSettings, login: SmsCredentials | null = null) {
  const was = smsFormOf(saved, login);
  const body: Record<string, unknown> = {};
  if (form.enabled !== was.enabled) body.enabled = form.enabled;
  if (form.encrypt !== was.encrypt) body.encrypt = form.encrypt;
  if (form.simSlot !== was.simSlot) body.simSlot = form.simSlot;
  if (form.gatewayUrl.trim() !== was.gatewayUrl) body.gatewayUrl = form.gatewayUrl.trim();
  if (form.dailyCap.trim() !== was.dailyCap) body.dailyCap = Number(form.dailyCap);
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
