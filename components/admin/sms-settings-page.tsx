'use client';

/**
 * Settings → SMS sending (row 239): the owner's Android phone texts the sign-up codes through
 * SMS Gateway for Android. Everything here is read by the backend on each SMS, so a save
 * applies at once, with no deploy. A super admin sees the saved login (read once per page load from
 * the audited /credentials route, kept only in memory); admins and viewers see only whether it is set.
 */

import * as React from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff, Plus, RefreshCw, Send, Smartphone, X } from 'lucide-react';
import { Chip } from '@/components/hallmark/chip';
import { PageHeader } from '@/components/hallmark/list';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { ContentSkeleton } from './content-skeleton';
import { FormActionBar } from './form-action-bar';
import { SegmentedControl } from './segmented-control';
import { useDashboardCopy } from './dashboard-text';
import { useOptionalDashboardLang } from '@/lib/dashboard-lang';
import { dashboardDateTime } from '@/lib/dashboard-date';
import { adminApi, type AdminApiError } from '@/lib/api/admin-client';
import { SMS_LIMITS, SMS_TEST_PHONES_MAX, smsAddTestPhone, smsCapError, smsFormOf, smsLimitError, smsLoginAfterSave, smsSaveBody, smsSecretLine, smsUrlError, smsWithDraftPhone, type SmsCredentials, type SmsForm, type SmsLimitKey, type SmsSettings, type SmsSimSlot, type SmsStatus, type SmsTestPhoneProblem } from '@/lib/sms-settings';

const SIM_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: '1', label: 'SIM 1' },
  { value: '2', label: 'SIM 2' },
];
const SECRETS = [
  { key: 'username', label: 'Gateway username', type: 'text' },
  { key: 'password', label: 'Gateway password', type: 'password' },
  { key: 'passphrase', label: 'Encryption passphrase (optional)', type: 'password' },
] as const;
// b45 #12: the send throttling the backend reads on each code
const LIMIT_FIELDS: { key: SmsLimitKey; label: string; unit: string; help: string }[] = [
  { key: 'resendWaitSeconds', label: 'Resend wait', unit: 'seconds', help: 'Seconds before the same number can ask for a new code.' },
  { key: 'codesPerHourPhone', label: 'Codes per hour (phone)', unit: 'per hour', help: 'Most codes one number can get in an hour.' },
  { key: 'codesPerHourIp', label: 'Codes per hour (device or IP)', unit: 'per hour', help: 'Most codes one device or internet connection can ask for in an hour.' },
  { key: 'confirmWaitSeconds', label: 'Confirm wait', unit: 'seconds', help: 'How long a send waits for your SMS phone to confirm. 0 = don’t wait.' },
];
const TEST_PHONE_PROBLEMS: Record<SmsTestPhoneProblem, string> = {
  invalid: 'Enter an Egyptian mobile like 01012345678, or a number with + and its country code.',
  duplicate: 'This number is already in the list.',
  full: 'Up to 20 test phones. Remove one first.',
};

export function SmsSettingsPage({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const lang = useOptionalDashboardLang()?.lang ?? 'en';
  const [saved, setSaved] = React.useState<SmsSettings | null>(null);
  const [form, setForm] = React.useState<SmsForm | null>(null);
  // the saved login, super admin only; never written to storage or the URL
  const [login, setLogin] = React.useState<SmsCredentials | null>(null);
  const [visible, setVisible] = React.useState({ password: false, passphrase: false });
  const [status, setStatus] = React.useState<SmsStatus | null>(null);
  const [checking, setChecking] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [testPhone, setTestPhone] = React.useState('');
  const [testing, setTesting] = React.useState(false);
  const [testError, setTestError] = React.useState('');
  const [phoneDraft, setPhoneDraft] = React.useState('');
  const [phoneProblem, setPhoneProblem] = React.useState<SmsTestPhoneProblem | null>(null);

  const checkPhone = React.useCallback(
    () =>
      adminApi
        .get<SmsStatus>('/v1/admin/sms/status')
        .then(setStatus)
        .catch(() => setStatus({ reachable: false, online: false, devices: [] }))
        .finally(() => setChecking(false)),
    [],
  );
  const load = React.useCallback(() => {
    void checkPhone();
    return Promise.all([
      adminApi.get<SmsSettings>('/v1/admin/sms'),
      // if this read fails the page falls back to the admin view of the secrets (empty fields, "Set" lines)
      canWrite ? adminApi.get<SmsCredentials>('/v1/admin/sms/credentials').catch(() => null) : null,
    ])
      .then(([data, shown]) => {
        setSaved(data);
        setLogin(shown);
        setForm(smsFormOf(data, shown));
      })
      .catch(() => setLoadError(true));
  }, [checkPhone, canWrite]);
  React.useEffect(() => {
    void load();
  }, [load]);

  // changed = something would be sent (060 vs 60 is no change), or a test phone is still in the add box
  const dirty = Boolean(form && saved && (Object.keys(smsSaveBody(form, saved, login)).length || phoneDraft.trim()));
  const capBad = form ? smsCapError(form.dailyCap) : false;
  const urlBad = form ? smsUrlError(form.gatewayUrl) : false;
  const limitsBad = form ? LIMIT_FIELDS.some(({ key }) => smsLimitError(key, form[key])) : false;
  const locked = !canWrite || saving;
  const set = <K extends keyof SmsForm>(key: K, value: SmsForm[K]) => setForm((current) => (current ? { ...current, [key]: value } : current));

  const addPhone = () => {
    if (locked || !form || !phoneDraft.trim()) return;
    const result = smsAddTestPhone(form.testPhones, phoneDraft);
    if ('problem' in result) return setPhoneProblem(result.problem);
    set('testPhones', result.list);
    setPhoneDraft('');
    setPhoneProblem(null);
  };

  const save = async () => {
    if (!canWrite || !form || !saved || capBad || urlBad || limitsBad) return;
    const merged = smsWithDraftPhone(form, phoneDraft);
    if ('problem' in merged) return setPhoneProblem(merged.problem);
    setPhoneDraft('');
    setForm(merged.form);
    setSaving(true);
    setError('');
    try {
      // PUT saves only the fields in the body (works on backends without PATCH too)
      const body = smsSaveBody(merged.form, saved, login);
      const data = await adminApi.put<SmsSettings>('/v1/admin/sms', body);
      // what was just saved is the login now, without reading it back (each read is an audited reveal)
      const next = smsLoginAfterSave(login, body);
      setSaved(data);
      setLogin(next);
      setForm(smsFormOf(data, next));
      toast.success(copy('Saved. The next SMS uses these settings.'));
      void checkPhone();
    } catch (caught) {
      const message = (caught as AdminApiError).message || copy('Could not save the SMS settings.');
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canWrite || testing || !testPhone.trim()) return;
    setTesting(true);
    setTestError('');
    try {
      await adminApi.post('/v1/admin/sms/test', { phone: testPhone.replace(/[\s-]/g, '') });
      toast.success(copy('Test SMS handed to the phone.'));
    } catch (caught) {
      const failure = caught as AdminApiError;
      setTestError(failure.status === 422 ? copy('Enter an Egyptian mobile number, 11 digits starting with 01.') : failure.message || copy('The test SMS was not sent.'));
    } finally {
      setTesting(false);
    }
  };

  const phone = status?.devices[0];
  const state: { label: string; tone: 'malachite' | 'carnelian' | 'amber' | 'neutral'; line: string } =
    !status ? { label: 'Checking the phone…', tone: 'neutral', line: '' }
    : saved && !saved.configured ? { label: 'Login not complete', tone: 'amber', line: copy('Add the gateway username and password below.') }
    : !status.reachable ? { label: 'Gateway not reachable', tone: 'carnelian', line: copy('The gateway did not answer, or it refused the login.') }
    : !phone ? { label: 'Phone offline', tone: 'carnelian', line: copy('No phone is registered on this gateway login yet.') }
    : { label: status.online ? 'Phone online' : 'Phone offline', tone: status.online ? 'malachite' : 'carnelian', line: copy('Last seen {date}').replace('{date}', dashboardDateTime(phone.lastSeen, lang)) };

  return (
    <div className="flex flex-col gap-6" data-slot="sms-settings-page">
      <div>
        <PageHeader className="mb-3" title={copy('SMS sending')} sub={copy('The phone that texts sign-up codes: which SIM, the gateway login and the daily limit.')}
          chips={!canWrite ? <Chip title={copy('Only a super admin can change SMS sending.')}>{copy('Read only')}</Chip> : undefined} />
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{copy('Swap the SIM in the phone, pick SIM 1/2 here, or paste another phone’s login. It applies at once.')}</p>
      </div>

      {loadError ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
            <p role="alert" className="text-sm text-muted-foreground">{copy('Could not load the SMS settings.')}</p>
            <Button type="button" variant="outline" onClick={() => { setLoadError(false); void load(); }}>{copy('Try again')}</Button>
          </CardContent>
        </Card>
      ) : !form || !saved ? (
        <Card><CardContent><ContentSkeleton /></CardContent></Card>
      ) : (
        <>
          <Card data-slot="sms-status">
            <CardHeader>
              <CardTitle>{copy('Sending phone')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="flex min-h-12 items-center gap-3">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-primary"><Smartphone className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0 flex-1" aria-live="polite">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
                    {phone?.name ? <span dir="auto" className="truncate">{phone.name}</span> : null}
                    <Chip tone={state.tone}>{copy(state.label)}</Chip>
                  </p>
                  {state.line ? <p className="text-xs text-muted-foreground">{state.line}</p> : null}
                </div>
                <Button type="button" variant="outline" size="icon" data-ro-allow="true" aria-label={copy('Check again')} title={copy('Check again')} disabled={checking} onClick={() => { setChecking(true); void checkPhone(); }}>
                  <RefreshCw className={checking ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'} aria-hidden="true" />
                </Button>
              </div>
              <div className="flex min-h-12 flex-col justify-center">
                <p className="text-xs text-muted-foreground">{copy('Codes sent today')}</p>
                <p className="text-sm font-medium tabular-nums text-foreground" data-slot="sms-sent-today">{copy('{sent} of {cap}').replace('{sent}', String(saved.sentToday)).replace('{cap}', String(saved.dailyCap))}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy('Sending')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex min-h-12 items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{copy('Send sign-up codes')}</p>
                  <p className="text-xs text-muted-foreground">{copy('When this is off nobody can verify a phone, so new accounts stay locked.')}</p>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:block">{copy(form.enabled ? 'On' : 'Off')}</span>
                <Switch checked={form.enabled} disabled={locked} onCheckedChange={(checked) => set('enabled', Boolean(checked))} aria-label={copy('Send sign-up codes')} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{copy('SIM card')}</Label>
                  <div className={locked ? 'pointer-events-none opacity-60' : undefined}>
                    <SegmentedControl label="SIM card" value={String(form.simSlot)} options={SIM_OPTIONS.map((option) => ({ ...option, disabled: locked }))} onValueChange={(value) => set('simSlot', (value === 'auto' ? 'auto' : Number(value)) as SmsSimSlot)} />
                  </div>
                  <p className="text-xs text-muted-foreground">{copy('Auto uses the SIM the phone sends SMS with by default.')}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card data-slot="sms-limits">
            <CardHeader>
              <CardTitle>{copy('Limits')}</CardTitle>
              <CardDescription>{copy('How often a code can be sent. Applies to the next code.')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {LIMIT_FIELDS.map(({ key, label, unit, help }) => {
                  const bad = smsLimitError(key, form[key]);
                  const { min, max } = SMS_LIMITS[key];
                  return (
                    <div key={key} className="space-y-1.5">
                      <Label htmlFor={`sms-${key}`}>{copy(label)}</Label>
                      <div className="relative">
                        <Input id={`sms-${key}`} type="number" inputMode="numeric" min={min} max={max} step={1} value={form[key]} disabled={locked} aria-invalid={bad} aria-describedby={`sms-${key}-unit sms-${key}-help`} className="pe-24 tabular-nums" data-slot={`sms-${key}`} onChange={(event) => set(key, event.target.value)} />
                        <span id={`sms-${key}-unit`} className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">{copy(unit)}</span>
                      </div>
                      <p id={`sms-${key}-help`} className={bad ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
                        {bad ? copy('Enter a whole number from {min} to {max}.').replace('{min}', String(min)).replace('{max}', String(max)) : copy(help)}
                      </p>
                    </div>
                  );
                })}
                <div className="space-y-1.5">
                  <Label htmlFor="sms-daily-cap">{copy('Daily limit')}</Label>
                  <div className="relative">
                    <Input id="sms-daily-cap" type="number" inputMode="numeric" min={0} max={100000} step={1} value={form.dailyCap} disabled={locked} aria-invalid={capBad} aria-describedby="sms-daily-cap-unit sms-daily-cap-help" className="pe-24 tabular-nums" onChange={(event) => set('dailyCap', event.target.value)} />
                    <span id="sms-daily-cap-unit" className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-xs text-muted-foreground">{copy('per day')}</span>
                  </div>
                  <p id="sms-daily-cap-help" className={capBad ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
                    {capBad ? copy('Enter a whole number from 0 to 100000.') : copy('No more codes go out after this many in one day. 0 stops every code.')}
                  </p>
                </div>
              </div>

              <div className="space-y-2" data-slot="sms-test-phones">
                <Label htmlFor="sms-test-phone-new">{copy('Test phones')}</Label>
                <p id="sms-test-phones-help" className="text-xs text-muted-foreground">{copy('These numbers skip the resend wait and hourly limits (not the daily cap).')}</p>
                {form.testPhones.length ? (
                  <ul className="flex flex-wrap gap-2" aria-label={copy('Test phones')}>
                    {form.testPhones.map((phone) => (
                      <li key={phone} className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-muted ps-3 pe-1 text-sm text-foreground">
                        <span dir="ltr" className="tabular-nums">{phone}</span>
                        <Button type="button" variant="ghost" size="icon-xs" className="rounded-full text-muted-foreground" disabled={locked} aria-label={copy('Remove {phone}').replace('{phone}', phone)} title={copy('Remove {phone}').replace('{phone}', phone)} onClick={() => set('testPhones', form.testPhones.filter((item) => item !== phone))}>
                          <X aria-hidden="true" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{copy('No test phones yet. Add your own number to resend to yourself freely.')}</p>
                )}
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-48 flex-1 sm:max-w-xs">
                    <Input id="sms-test-phone-new" type="tel" inputMode="tel" dir="ltr" autoComplete="off" placeholder="01012345678" value={phoneDraft} disabled={locked || form.testPhones.length >= SMS_TEST_PHONES_MAX} aria-invalid={Boolean(phoneProblem)} aria-describedby={phoneProblem ? 'sms-test-phone-problem sms-test-phones-help' : 'sms-test-phones-help'}
                      onChange={(event) => { setPhoneDraft(event.target.value); setPhoneProblem(null); }}
                      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addPhone(); } }} />
                  </div>
                  <Button type="button" variant="outline" disabled={locked || !phoneDraft.trim()} onClick={addPhone} data-trace-id="sms-test-phone-add">
                    <Plus className="size-4" aria-hidden="true" />
                    {copy('Add test phone')}
                  </Button>
                  {phoneProblem ? <p id="sms-test-phone-problem" role="alert" className="basis-full text-xs text-destructive">{copy(TEST_PHONE_PROBLEMS[phoneProblem])}</p> : null}
                </div>
              </div>

              {saved.testApiEnabled !== undefined ? (
                <div className="flex min-h-12 items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">{copy('Test SMS API')}</p>
                    <p className="text-xs text-muted-foreground">{copy('New app versions try different SMS texts and code lengths, and track which codes arrive. Off: they send the normal code.')}</p>
                  </div>
                  <span className="hidden text-xs text-muted-foreground sm:block">{copy(form.testApiEnabled ? 'On' : 'Off')}</span>
                  <Switch checked={form.testApiEnabled} disabled={locked} onCheckedChange={(checked) => set('testApiEnabled', Boolean(checked))} aria-label={copy('Test SMS API')} />
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy('Gateway login')}</CardTitle>
              <CardDescription>{copy('From the SMS Gateway app on the phone. Saved encrypted; only a super admin can see it.')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!saved.canSaveSecrets ? <p role="status" className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{copy('The server has no SETTINGS_ENC_KEY, so a login cannot be saved here yet.')}</p> : null}
              <div className="space-y-1.5">
                <Label htmlFor="sms-url">{copy('Gateway address')}</Label>
                <Input id="sms-url" type="url" inputMode="url" dir="ltr" autoComplete="off" spellCheck={false} value={form.gatewayUrl} placeholder={saved.gatewayUrl} disabled={locked} aria-invalid={urlBad} aria-describedby="sms-url-help" onChange={(event) => set('gatewayUrl', event.target.value)} />
                <p id="sms-url-help" className={urlBad ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
                  {urlBad ? copy('Enter a full address like https://host/api/3rdparty/v1, with no login inside it.') : copy('Our own server ends with /api/3rdparty/v1. Leave empty to use the server default.')}
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {SECRETS.map(({ key, label, type }) => {
                  const line = smsSecretLine(saved[key], Boolean(login));
                  const masked = key !== 'username';
                  const shown = masked && visible[key];
                  return (
                    <div key={key} className="space-y-1.5">
                      <Label htmlFor={`sms-${key}`}>{copy(label)}</Label>
                      {/* prefilled only for a super admin (login read from the audited route); masked until the eye is pressed */}
                      <div className="relative" dir="ltr">
                        <Input id={`sms-${key}`} type={shown ? 'text' : type} dir="ltr" autoComplete={type === 'password' ? 'new-password' : 'off'} spellCheck={false} value={form[key]} placeholder={copy('Type a new value to change it')} disabled={locked || !saved.canSaveSecrets || (key === 'passphrase' && !form.encrypt)} aria-describedby={`sms-${key}-help`} className={masked && login ? 'pe-9' : undefined} data-slot={`sms-${key}`} onChange={(event) => set(key, event.target.value)} />
                        {masked && login ? (
                          <Button type="button" variant="ghost" size="icon" className="absolute inset-y-0 end-0 rounded-full text-muted-foreground" aria-label={copy(shown ? 'Hide {field}' : 'Show {field}').replace('{field}', copy(label))} aria-pressed={shown} aria-controls={`sms-${key}`} data-ro-allow="true" onClick={() => setVisible((current) => ({ ...current, [key]: !current[key] }))}>
                            {shown ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                          </Button>
                        ) : null}
                      </div>
                      <p id={`sms-${key}-help`} className="text-xs text-muted-foreground" data-secret-state={saved[key].set ? 'set' : 'unset'}>{copy(line.text).replace('{date}', dashboardDateTime(line.date, lang))}</p>
                    </div>
                  );
                })}
              </div>
              <div className="flex min-h-12 items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{copy('End-to-end encryption')}</p>
                  <p className="text-xs text-muted-foreground">{copy('The number and the code are encrypted before they leave 5argny; only the phone can read them. With no passphrase, the phone’s own key is used.')}</p>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:block">{copy(form.encrypt ? 'On' : 'Off')}</span>
                <Switch checked={form.encrypt} disabled={locked} onCheckedChange={(checked) => set('encrypt', Boolean(checked))} aria-label={copy('End-to-end encryption')} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{copy('Send a test SMS')}</CardTitle>
              <CardDescription>{copy('Texts "5argny test SMS" with the saved settings. Save first if you changed something.')}</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => void sendTest(event)} noValidate>
                <div className="min-w-48 flex-1 space-y-1.5 sm:max-w-xs">
                  <Label htmlFor="sms-test-phone">{copy('Phone number')}</Label>
                  <Input id="sms-test-phone" type="tel" inputMode="tel" dir="ltr" autoComplete="off" placeholder="01012345678" value={testPhone} disabled={!canWrite || testing} aria-invalid={Boolean(testError)} aria-describedby={testError ? 'sms-test-error' : undefined} onChange={(event) => setTestPhone(event.target.value)} />
                </div>
                <Button type="submit" variant="outline" disabled={!canWrite || testing || !testPhone.trim()} data-trace-id="sms-test-send">
                  <Send className="size-4 rtl:-scale-x-100" aria-hidden="true" />
                  {copy(testing ? 'Sending…' : 'Send test SMS')}
                </Button>
                {testError ? <p id="sms-test-error" role="alert" className="basis-full text-xs text-destructive">{testError}</p> : null}
              </form>
            </CardContent>
          </Card>

          <FormActionBar
            dirty={dirty}
            saving={saving}
            error={error}
            disabled={!canWrite || capBad || urlBad || limitsBad}
            disabledReason={!canWrite ? copy('Only a super admin can change SMS sending.') : capBad || urlBad || limitsBad ? copy('Fix the highlighted fields before saving.') : undefined}
            onSave={() => {
              void save();
            }}
            cancelHref="/dashboard/settings"
            primaryLabel={copy('Save SMS settings')}
            traceId="sms-settings-save"
          />
        </>
      )}
    </div>
  );
}
