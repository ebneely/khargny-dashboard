'use client';

// Inbox: messages people send from the website's and the app's Contact form (row 234).
import * as React from 'react';
import { Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button as KitButton } from '@/components/hallmark/button';
import { Chip } from '@/components/hallmark/chip';
import { Row } from '@/components/hallmark/list';
import { Segmented } from '@/components/hallmark/segmented';
import { useSubscriberResource } from '@/lib/api/hooks/use-subscriber-resource';
import { loadContactMessages, setContactMessageStatus, whatsappLink, type ContactMessage, type ContactStatus } from '@/lib/api/contact-messages';
import { Age, CardHead, CardMeta, QueueCard, QueueSection } from './inbox-cards';
import { useSubscriberText } from './subscriber-ui';

export function ContactMessages({ canWrite }: { canWrite: boolean }) {
  const { text } = useSubscriberText();
  const [status, setStatus] = React.useState<ContactStatus>('new');
  const load = React.useCallback(() => loadContactMessages(status), [status]);
  const resource = useSubscriberResource(load);
  const [savingId, setSavingId] = React.useState<string | null>(null);
  const rows = resource.data?.rows ?? [];
  const topics: Record<ContactMessage['topic'], string> = { 'suggest-place': text('Suggests a place', 'يقترح مكان'), 'wrong-info': text('Wrong information', 'معلومة غلط'), business: text('Business', 'أعمال'), other: text('Something else', 'شيء آخر') };
  const move = async (row: ContactMessage, next: ContactStatus) => {
    setSavingId(row.id);
    try {
      await setContactMessageStatus(row.id, next);
      toast.success(next === 'done' ? text('Marked done.', 'اتعلّمت كمنتهية.') : next === 'read' ? text('Marked read.', 'اتعلّمت كمقروءة.') : text('Back in New.', 'رجعت للجديد.'));
      await resource.refetch();
    } catch { toast.error(text('Could not save. Try again.', 'تعذر الحفظ. حاول تاني.')); }
    finally { setSavingId(null); }
  };
  return <QueueSection title={text('Messages', 'الرسائل')} count={resource.data?.total} loading={resource.loading && !resource.data} error={resource.error ? text('Could not load the messages.', 'تعذر تحميل الرسائل.') : null} onRetry={() => { void resource.refetch(); }}
    actions={<Segmented size="sm" label={text('Message status', 'حالة الرسالة')} value={status} onChange={setStatus} options={[{ value: 'new', label: text('New', 'جديد') }, { value: 'read', label: text('Read', 'مقروء') }, { value: 'done', label: text('Done', 'منتهي') }]} />}
    empty={!rows.length ? { title: status === 'new' ? text('No new messages.', 'لا توجد رسائل جديدة.') : text('Nothing here.', 'لا يوجد شيء هنا.'), body: text('Messages sent from Contact us on the website and the app land here. Reply by email or WhatsApp, then mark the message done.', 'الرسائل اللي بتتبعت من «تواصل معنا» في الموقع والتطبيق بتظهر هنا. رد بالإيميل أو واتساب، وبعدها علّم الرسالة كمنتهية.') } : null}>
    {rows.map((row) => {
      const busy = savingId === row.id;
      return <QueueCard key={row.id} className="space-y-3">
        <CardHead
          name={<span dir="auto">{row.name || text('No name', 'بدون اسم')}</span>}
          chips={<Chip tone="lapis">{topics[row.topic] ?? topics.other}</Chip>}
          actions={canWrite && <>
            {row.status === 'new' && <KitButton variant="soft" size="sm" data-key="r" disabled={busy} onClick={() => { void move(row, 'read'); }}>{text('Mark read', 'علّم كمقروءة')}</KitButton>}
            {row.status === 'done'
              ? <KitButton variant="soft" size="sm" disabled={busy} onClick={() => { void move(row, 'new'); }}>{text('Reopen', 'افتحها تاني')}</KitButton>
              : <KitButton variant="primary" size="sm" data-key="a" icon={<Check aria-hidden />} pending={busy} disabled={busy} onClick={() => { void move(row, 'done'); }}>{text('Done', 'تم')}</KitButton>}
          </>}
        />
        <p dir="auto" className="hm-msg text-body text-hm-secondary">{row.message}</p>
        <div className="hm-grp text-body">
          {row.email && <Row label={text('Email', 'الإيميل')}><a className="hm-link" dir="ltr" href={`mailto:${row.email}`}>{row.email}</a></Row>}
          {row.phone && <Row label={text('Phone', 'الهاتف')}><a className="hm-link tabular-nums" dir="ltr" target="_blank" rel="noreferrer" href={whatsappLink(row.phone)}>{row.phone}</a></Row>}
        </div>
        <CardMeta>
          <Chip tone="basalt">{row.lang === 'ar' ? text('Wrote in Arabic', 'كتب بالعربي') : text('Wrote in English', 'كتب بالإنجليزي')}</Chip>
          {row.userId && <Chip tone="faience">{text('Has an account', 'عنده حساب')}</Chip>}
          <Age createdAt={row.createdAt} />
        </CardMeta>
      </QueueCard>;
    })}
  </QueueSection>;
}
