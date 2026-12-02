'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { buttonClass } from '@/components/hallmark/button';
import { Chip, type Tone } from '@/components/hallmark/chip';
import { EmptyState, ErrorState, Skeleton } from '@/components/hallmark/feedback';
import { Group, Row } from '@/components/hallmark/list';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { summarize, type ServiceState, type SystemStatusBody } from '@/lib/uptime-status';

const REFRESH_MS = 60_000;
const TONE: Record<ServiceState, Tone> = { up: 'malachite', down: 'carnelian', slow: 'amber' };
const TOOLS = [
  { name: 'SigNoz', href: 'https://signoz.5argny.com' },
  { name: 'Bugsink', href: 'https://bugsink.5argny.com' },
  { name: 'Uptime Kuma', href: 'https://status-admin.5argny.com' },
];

/** Today's "System status" card: one row per monitored service, from Uptime Kuma via /api/system-status. */
export function SystemStatusCard() {
  const { lang, pick } = useDashboardLang();
  const num = (v: number, digits = 0) => v.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', { maximumFractionDigits: digits });
  const [data, setData] = React.useState<SystemStatusBody | null>(null);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch('/api/system-status', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as SystemStatusBody);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  // Refresh every 60 s, only while the tab is visible; coming back to the tab refreshes at once.
  React.useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') void load(); };
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  const word = (s: ServiceState) => (s === 'up' ? pick('شغال', 'Up') : s === 'down' ? pick('واقع', 'Down') : pick('بطيء', 'Slow'));
  const { down, slow } = data ? summarize(data.services) : { down: 0, slow: 0 };
  const header = !data ? null : down ? <Chip tone="carnelian">{num(down)} {pick('واقعة', 'down')}</Chip>
    : slow ? <Chip tone="amber">{num(slow)} {pick('بطيئة', 'slow')}</Chip> : <Chip tone="malachite">{pick('كل الخدمات شغالة', 'All systems up')}</Chip>;

  return (
    <section aria-label={pick('حالة النظام', 'System status')} data-slot="system-status" className="hallmark space-y-2">
      <Group title={pick('حالة النظام', 'System status')} action={header}>
        {!data && !failed ? <Skeleton lines={4} className="rounded-none bg-transparent" />
          : !data ? <div className="p-3"><ErrorState message={pick('مقدرناش نجيب حالة النظام.', 'Could not load the system status.')} retryLabel={pick('حاول تاني', 'Retry')} onRetry={() => { void load(); }} /></div>
          : !data.services.length ? <EmptyState title={pick('مفيش خدمات متراقبة لسه.', 'No services are being watched yet.')} />
          : <>
            {failed && <div className="p-3 pb-0"><ErrorState message={pick('آخر قراءة معروضة، والتحديث فشل.', 'Showing the last reading; the refresh failed.')} retryLabel={pick('حاول تاني', 'Retry')} onRetry={() => { void load(); }} /></div>}
            {data.services.map((s) => (
              <Row key={s.id}>
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate text-sm" title={s.name}>{s.name}</span>
                  <Chip tone={TONE[s.state]}>{word(s.state)}</Chip>
                  <span dir="ltr" className="w-14 shrink-0 text-end text-meta tabular-nums text-hm-secondary" title={pick('نسبة التشغيل آخر ٢٤ ساعة', 'Uptime, last 24 h')}>{s.uptime === null ? '—' : `${num(s.uptime, 1)}%`}</span>
                  <span dir="ltr" className="w-16 shrink-0 text-end text-meta tabular-nums text-hm-secondary" title={pick('آخر زمن استجابة', 'Latest response time')}>{s.ping === null ? '—' : `${num(s.ping)} ms`}</span>
                </div>
              </Row>
            ))}
          </>}
      </Group>
      <div className="flex flex-wrap gap-2 px-1">
        {TOOLS.map((t) => (
          <a key={t.name} href={t.href} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'soft', size: 'sm' })}>{t.name}<ExternalLink className="size-3.5" aria-hidden="true" /></a>
        ))}
      </div>
    </section>
  );
}
