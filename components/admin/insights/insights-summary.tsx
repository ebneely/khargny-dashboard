'use client';

import { MapPin, Building2, Shapes, FileEdit } from 'lucide-react';
import { DashboardText } from '@/components/admin/dashboard-text';
import { engagementMetrics } from '@/lib/engagement';
import { useDashboardLang } from '@/lib/dashboard-lang';
import type { AnalyticsOverview } from '@/lib/api/hooks/use-analytics';
import { StatTile } from './stat-tile';
import { useDashboardCopy } from '@/components/admin/dashboard-text';
import { peopleLine, pickMode, repeatTimes, type PeopleMode } from '@/lib/people';
import type { PeopleMetric, PeopleRow } from '@/lib/api/people';

/** Engagement and catalogue tiles: the dashboard home and the Analytics overview show the same block. */
export function InsightsSummary({ data, loading: isLoading, lang: requestedLanguage, people, mode = 'all' }: { data: AnalyticsOverview | null; loading: boolean; lang?: 'ar' | 'en'; /** Decision 0009: the site's people per metric for the same window. */ people?: PeopleRow | null; /** Decision 0009: All, People, New or Returning; drives each tile's number. */ mode?: PeopleMode }) {
  const { lang: currentLanguage } = useDashboardLang();
  const lang = requestedLanguage ?? currentLanguage;
  const t = data?.totals;
  const copy = useDashboardCopy();
  const value = (metric: PeopleMetric, all?: number) => {
    if (mode === 'all') return all;
    const cell = people?.[metric];
    // A group with no prepared people shows —, never a made-up number.
    return cell ? pickMode(all ?? 0, cell, mode) ?? undefined : undefined;
  };
  const hintFor = (metric: PeopleMetric, all?: number) => {
    if (mode === 'all') return peopleLine(all ?? 0, people?.[metric], { people: copy('people'), fresh: copy('new'), each: copy('each') }) || undefined;
    const repeat = repeatTimes(all ?? 0, people?.[metric]?.people ?? 0);
    return repeat === null ? copy('No people count prepared for this window yet.') : `${repeat.toFixed(1)}× ${copy('Repeat')}`;
  };
  return (
    <>
      <section aria-labelledby="insights-engagement">
        <h2 id="insights-engagement" className="sr-only">
          <DashboardText>Engagement</DashboardText>
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          <StatTile label="Views" value={value('views', t?.views)} hint={hintFor('views', t?.views)} icon={engagementMetrics[0].icon} loading={isLoading} />
          <StatTile label="Saves" value={value('saves', t?.saves)} hint={hintFor('saves', t?.saves)} icon={engagementMetrics[1].icon} loading={isLoading} />
          <StatTile
            label="5argny taps"
            value={value('goes', t?.directions)}
            hint={hintFor('goes', t?.directions)}
            icon={engagementMetrics[3].icon}
            loading={isLoading}
          />
          <StatTile label="Likes" value={value('likes', t?.likes ?? undefined)} hint={hintFor('likes', t?.likes ?? undefined)} icon={engagementMetrics[2].icon} loading={isLoading} />
          <StatTile
            label="Live places"
            value={t?.places ?? 0}
            hint={t?.draftPlaces ? `${t.draftPlaces} ${lang === 'ar' ? 'في المسودة' : 'in draft'}` : undefined}
            icon={MapPin}
            loading={isLoading}
          />
        </div>
      </section>

      {/* Catalogue size — context, deliberately quieter than engagement. */}
      <section aria-labelledby="insights-catalogue">
        <h2 id="insights-catalogue" className="sr-only">
          <DashboardText>Catalogue</DashboardText>
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">
          <StatTile label="Cities" value={t?.cities ?? 0} icon={Building2} loading={isLoading} />
          {/* Areas = distinct regions that have at least one live place, since a city can hold
              many. Counted from the byRegion breakdown the endpoint already returns. */}
          <StatTile
            label="Areas"
            value={data?.byRegion?.length ?? 0}
            hint="Across all cities"
            icon={engagementMetrics[3].icon}
            loading={isLoading}
          />
          <StatTile
            label="Activities"
            value={t?.categories ?? 0}
            icon={Shapes}
            loading={isLoading}
          />
          <StatTile
            label="Drafts"
            value={t?.draftPlaces ?? 0}
            hint="Not visible to visitors"
            icon={FileEdit}
            loading={isLoading}
          />
        </div>
      </section>
    </>
  );
}
