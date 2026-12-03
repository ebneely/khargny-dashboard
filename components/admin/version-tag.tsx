'use client';

// The dashboard's own version, always in the top bar: the build under the person's eyes, beside the API's.
import * as React from 'react';
import { adminApi } from '@/lib/api/admin-client';

const VERSION = process.env.NEXT_PUBLIC_DASHBOARD_VERSION ?? '';
const BUILT_AT = process.env.NEXT_PUBLIC_DASHBOARD_BUILT_AT ?? '';

/** "3 Dec 2026, 2:05 PM": the build moment in Cairo time, 12-hour clock. */
function builtLine(): string {
  if (!BUILT_AT) return '';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(BUILT_AT)).replace(/(am|pm)$/i, (match) => match.toUpperCase());
}

/** One muted line in the top bar: `v1.1.0 · API 1.0.27`, the API's version read once per page load. */
export function VersionTag() {
  const [api, setApi] = React.useState<{ version: string; commit: string | null } | null>(null);
  // Read once per page load: the API's version moves slower than any page.
  React.useEffect(() => {
    let live = true;
    adminApi.get<{ version: string; commit: string | null }>('/v1/health/version')
      .then((data) => { if (live && data) setApi(data); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);
  const built = builtLine();
  const title = [
    `Dashboard ${VERSION}${built ? `, built ${built}` : ''}`,
    api ? `Backend ${api.version}${api.commit ? ` (${api.commit.slice(0, 7)})` : ''}` : '',
  ].filter(Boolean).join(' · ');
  return <span dir="ltr" title={title} className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-tertiary">
    v{VERSION}<span className="hidden sm:inline">{` · API ${api?.version ?? '—'}`}</span>
  </span>;
}
