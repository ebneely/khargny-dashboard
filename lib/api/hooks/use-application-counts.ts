'use client';

import * as React from 'react';
import { applicationsApi } from '@/lib/api/applications';

/** How many applications wait for the team (GET /v1/admin/applications/counts), for the top panel badge. */
export function useApplicationCounts(key?: string) {
  const [data, setData] = React.useState<{ mp: number; subs: number; total: number } | null>(null);
  const [revision, setRevision] = React.useState(0);
  React.useEffect(() => {
    let live = true;
    applicationsApi.counts().then((counts) => { if (live) setData(counts); }).catch(() => undefined);
    return () => { live = false; };
  }, [key, revision]);
  const refetch = React.useCallback(() => setRevision((value) => value + 1), []);
  return { data, refetch };
}
