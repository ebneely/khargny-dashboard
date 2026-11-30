'use client';

// "Linked 5argny user": the one 5argny account a subscriber or a lister signs in with.
// The team can link an existing record to a user by email (a phone match is never trusted).
import * as React from 'react';
import { toast } from 'sonner';
import { Link2, Unlink } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Field, Input } from '@/components/hallmark/fields';
import { Group, Row } from '@/components/hallmark/list';
import { Sheet } from '@/components/hallmark/sheet';
import { applicationError, applicationsApi, type LinkedUser as User } from '@/lib/api/applications';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { useSubscriberText } from '../subscriber-ui';

export function LinkedUser({ kind, id, canWrite }: { kind: 'subscribers' | 'listers'; id: string; canWrite: boolean }) {
  const { text, lang } = useSubscriberText();
  const load = React.useCallback(() => applicationsApi.linkedUser(kind, id), [kind, id]);
  const resource = useSubscriberResource(load);
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const user: User | null | undefined = resource.data ? resource.data.user : undefined;

  const close = () => { setOpen(false); setEmail(''); setError(''); };
  const link = async () => {
    if (busy || !email.trim()) return;
    setBusy(true); setError('');
    try { await applicationsApi.link(kind, id, email.trim()); toast.success(text('Linked.', 'اتربط.')); close(); await resource.refetch(); }
    catch (caught) { setError(applicationError(caught, lang)); }
    finally { setBusy(false); }
  };
  const unlink = async () => {
    if (busy) return;
    setBusy(true);
    try { await applicationsApi.unlinkSubscriber(id); toast.success(text('Unlinked.', 'اتفك الربط.')); await resource.refetch(); }
    catch (caught) { toast.error(applicationError(caught, lang)); }
    finally { setBusy(false); }
  };

  return <Group title={text('5argny sign-in', 'دخول خرجني')} className="max-w-xl">
    <Row label={text('Linked 5argny user', 'مستخدم خرجني المربوط')}>
      <div className="flex flex-wrap items-center gap-2">
        {resource.loading && user === undefined && !resource.error && <span className="hm-meta" role="status">{text('Loading…', 'بيحمّل…')}</span>}
        {resource.error && <><span className="hm-meta text-danger" role="alert">{text('Could not load.', 'مقدرناش نحمّل.')}</span><Button variant="quiet" size="sm" onClick={() => { void resource.refetch(); }}>{text('Try again', 'جرّب تاني')}</Button></>}
        {user && <><span dir="ltr" className="font-medium">{user.email}</span><Chip tone="malachite">{text('Linked', 'مربوط')}</Chip></>}
        {user === null && <Chip tone="neutral">{text('Not linked', 'مش مربوط')}</Chip>}
        {canWrite && user !== undefined && <Button variant="soft" size="sm" icon={<Link2 aria-hidden />} onClick={() => setOpen(true)}>{text('Link to user', 'اربط بمستخدم')}</Button>}
        {canWrite && user && kind === 'subscribers' && <Button variant="quiet" size="sm" icon={<Unlink aria-hidden />} pending={busy && !open} onClick={() => { void unlink(); }}>{text('Unlink', 'فك الربط')}</Button>}
      </div>
    </Row>
    <Sheet open={open} onOpenChange={(next) => { if (!next) close(); }} title={text('Link to a 5argny user', 'اربط بمستخدم خرجني')} description={text('Type the email the person signed up with. A phone number is never enough.', 'اكتب الإيميل اللي الشخص سجّل بيه. الرقم لوحده مش كفاية.')} width="sm"
      footer={<><Button variant="quiet" onClick={close} disabled={busy}>{text('Cancel', 'إلغاء')}</Button><Button variant="primary" disabled={!email.trim()} pending={busy} onClick={() => { void link(); }}>{text('Link', 'اربط')}</Button></>}>
      <Field label={text('Email', 'الإيميل')} error={error || undefined} htmlFor="link-email">
        <Input id="link-email" type="email" dir="ltr" autoFocus value={email} onChange={(event) => setEmail(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void link(); }} />
      </Field>
    </Sheet>
  </Group>;
}
