'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { PageActions } from './page-actions';
import { HomeSections } from './ads-home-sections';
import { LoadingState } from './subscriber-ui';
import { useDashboardCopy } from './dashboard-text';
import { PageHeader } from '@/components/hallmark/list';

/** Places > Collections: the team's collections (the website home sections), edited in one place. */
export function CollectionsPage({ canWrite }: { canWrite: boolean }) {
  return <React.Suspense fallback={<LoadingState />}><CollectionsContent canWrite={canWrite} /></React.Suspense>;
}

function CollectionsContent({ canWrite }: { canWrite: boolean }) {
  const copy = useDashboardCopy();
  const adding = useSearchParams().get('add') === 'section';
  return <div className="min-w-0 space-y-6">
    <PageHeader className="mb-0" title={copy('Collections')} sub={copy('Lists of places made by the team. Each has a title in Arabic and English, its places in order, and a cover from its first places\u2019 photos.')} actions={<PageActions form={adding && canWrite} actions={[{ label: 'New collection', href: '/dashboard/places/library/collections?add=section', allowed: canWrite, icon: <Plus className="size-4" aria-hidden="true" /> }]} />} />
    <HomeSections canWrite={canWrite} />
  </div>;
}
