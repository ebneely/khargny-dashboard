// Row 239: Settings → SMS sending. The backend's /v1/admin/sms never returns a secret, only whether each one
// is set, where it comes from and when it last changed; the form sends a secret only when one was typed.

export type SmsSecretState = { set: boolean; source: 'dashboard' | 'env' | null; changedAt: string | null };
export type SmsSimSlot = 'auto' | 1 | 2;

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

/** What the form holds. The three secret fields start empty every time: empty means "keep what is saved". */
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

export const smsFormOf = (saved: SmsSettings): SmsForm => ({
  enabled: saved.enabled,
  // an address that comes from the server's own configuration is shown as the placeholder, not as a typed value
  gatewayUrl: saved.gatewayUrlSource === 'dashboard' ? saved.gatewayUrl : '',
  encrypt: saved.encrypt,
  simSlot: saved.simSlot,
  dailyCap: String(saved.dailyCap),
  username: '',
  password: '',
  passphrase: '',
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

/** The PUT body: only what changed, and a secret only when one was typed. Never an empty secret, never a saved one. */
export function smsSaveBody(form: SmsForm, saved: SmsSettings) {
  const was = smsFormOf(saved);
  const body: Record<string, unknown> = {};
  if (form.enabled !== was.enabled) body.enabled = form.enabled;
  if (form.encrypt !== was.encrypt) body.encrypt = form.encrypt;
  if (form.simSlot !== was.simSlot) body.simSlot = form.simSlot;
  if (form.gatewayUrl.trim() !== was.gatewayUrl) body.gatewayUrl = form.gatewayUrl.trim();
  if (form.dailyCap.trim() !== was.dailyCap) body.dailyCap = Number(form.dailyCap);
  for (const key of ['username', 'password', 'passphrase'] as const) if (form[key]) body[key] = form[key];
  return body;
}

/** The one-line state under each secret field. `{date}` is filled by the page with the dashboard's own formatter. */
export function smsSecretLine(state: SmsSecretState): { text: string; date: string | null } {
  if (!state.set) return { text: 'Not set yet', date: null };
  if (state.source === 'env') return { text: 'Set on the server. Type here to replace it.', date: null };
  return { text: 'Set. Last changed {date}. Leave empty to keep it.', date: state.changedAt };
}
