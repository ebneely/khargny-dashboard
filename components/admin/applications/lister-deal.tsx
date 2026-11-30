'use client';

// The lister page's 5argny deal: whether the team let it in, the discount agreed, the linked user.
import * as React from 'react';
import { toast } from 'sonner';
import Link from '@/components/lang-link';
import { Button } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Field, Input } from '@/components/hallmark/fields';
import { Group, Row } from '@/components/hallmark/list';
import { applicationError, applicationsApi } from '@/lib/api/applications';
import type { ListerDetail } from '@/lib/api/tourism';
import { useSubscriberText } from '../subscriber-ui';
import { LinkedUser } from './linked-user';
import { StateChip } from './application-sheet';

export function ListerDeal({ lister, listerId, canWrite, onSaved }: { lister: Pick<ListerDetail, 'approval' | 'discountPercent'>; listerId: string; canWrite: boolean; onSaved: () => void }) {
  const { text, lang } = useSubscriberText();
  const saved = lister.discountPercent == null ? '' : String(lister.discountPercent);
  const [value, setValue] = React.useState(saved);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const number = value.trim() === '' ? null : Number(value);
  const bad = number !== null && (!Number.isInteger(number) || number < 0 || number > 100);
  const save = async () => {
    if (busy || bad) return;
    setBusy(true); setError('');
    try { await applicationsApi.setDiscount(listerId, number); toast.success(text('Discount saved.', 'اتحفظ الخصم.')); onSaved(); }
    catch (caught) { setError(applicationError(caught, lang)); }
    finally { setBusy(false); }
  };
  return <div className="space-y-4">
    <Group title={text('5argny deal', 'اتفاق خرجني')} className="max-w-xl">
      <Row label={text('Application', 'الطلب')}><div className="flex flex-wrap items-center gap-2"><StateChip state={lister.approval} />
        {lister.approval !== 'approved' && <Chip tone="amber">{text('Its trips are not public', 'رحلاته مش ظاهرة للناس')}</Chip>}
        <Link className="hm-link" href="/dashboard/applications">{text('Open Applications', 'افتح الطلبات')}</Link></div></Row>
      <Row label={text('Discount', 'الخصم')}>
        <div className="flex flex-wrap items-center gap-2">
          <Field label={<span className="sr-only">{text('5argny discount (%)', 'خصم خرجني (%)')}</span>} error={bad ? text('Use a whole number from 0 to 100.', 'اكتب رقم صحيح من 0 لـ 100.') : error || undefined} htmlFor="lister-discount">
            <Input id="lister-discount" type="number" inputMode="numeric" min={0} max={100} value={value} disabled={!canWrite || busy} onChange={(event) => setValue(event.target.value)} placeholder={text('No discount', 'من غير خصم')} className="w-32" />
          </Field>
          {canWrite && <Button variant="soft" size="sm" disabled={bad || value === saved} pending={busy} onClick={() => { void save(); }}>{text('Save discount', 'احفظ الخصم')}</Button>}
        </div>
      </Row>
    </Group>
    <LinkedUser kind="listers" id={listerId} canWrite={canWrite} />
  </div>;
}
