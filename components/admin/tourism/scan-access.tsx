'use client';

// Row 260: the team's QR-scan switch for one Trip Manager, and the list of requests waiting for it.
import * as React from 'react';
import Link from '@/components/lang-link';
import { Chip } from '@/components/hallmark/chip';
import { Switch } from '@/components/hallmark/controls';
import { Group, Row } from '@/components/hallmark/list';
import { adminApi } from '@/lib/api/admin-client';
import { TOURISM_API, type ScanRequest, type ScanRequestRow } from '@/lib/api/tourism';
import { DateCell } from '../date-cell';
import { useTourismAction, useTourismText } from './tourism-ui';

export function ScanAccess({ listerId, enabled, requests, canWrite, onChanged }: { listerId: string; enabled: boolean; requests: ScanRequest[]; canWrite: boolean; onChanged: () => unknown }) {
  const { text } = useTourismText();
  const { run, busy } = useTourismAction(onChanged);
  const open = requests.find((request) => request.state === 'open');
  const flip = (next: boolean) => run(() => adminApi.post(`${TOURISM_API}/agencies/${listerId}/scan-access`, { enabled: next }), next ? text('QR scan is on for this Trip Manager.', 'اتفتح مسح الـQR للمنظّم ده.') : text('QR scan is off for this Trip Manager.', 'اتقفل مسح الـQR للمنظّم ده.'));
  return <Group title={text('QR scan', 'مسح الـQR')} className="max-w-xl">
    <Row><Switch checked={enabled} disabled={!canWrite || busy} onChange={(next) => { void flip(next); }} label={text('Can scan customer QR', 'يقدر يمسح QR العملاء')} hint={text('Off by default for everyone. Turn it on by invitation.', 'مقفول للكل من الأول. بتفتحه بدعوة منك.')} /></Row>
    {open && <Row label={text('Request', 'الطلب')}><div className="flex flex-wrap items-center gap-2"><Chip tone="amber">{text('Asked for access', 'طلب يفتحه')}</Chip><DateCell value={open.createdAt} />{open.note && <span className="text-meta text-tertiary"><bdi>{open.note}</bdi></span>}</div></Row>}
  </Group>;
}

/** Requests still waiting, each linking to the lister page where the switch is. */
export function ScanRequestsWaiting({ rows }: { rows: ScanRequestRow[] }) {
  const { text } = useTourismText();
  if (!rows.length) return null;
  return <Group title={text(`QR scan requests waiting (${rows.length})`, `طلبات مسح الـQR المستنية (${rows.length})`)}>
    {rows.map((row) => <Row key={row.id}><div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/dashboard/marketplace/hosts/${row.agencyId}`} className="font-medium"><bdi>{row.agencyName}</bdi></Link><span className="flex items-center gap-2 text-meta text-tertiary">{row.note && <bdi>{row.note}</bdi>}<DateCell value={row.createdAt} /></span></div></Row>)}
  </Group>;
}
