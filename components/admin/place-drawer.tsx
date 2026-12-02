'use client';

import * as React from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';
import Link from '@/components/lang-link';
import { Button, ButtonLink } from '@/components/hallmark/button';
import { Group, Row } from '@/components/hallmark/list';
import type { AdminPlace } from '@/lib/api/types';
import { dashboardDate } from '@/lib/dashboard-date';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { placeCover } from '@/lib/place-list';
import { priceBandLabel } from '@/lib/price-bands';
import { placePublicState } from '@/lib/place-public-state';
import { useDashboardCopy } from './dashboard-text';

/** The widest screens (row 33 P5): Places shows two more columns and a row opens this drawer without leaving the list. */
export const WIDE_QUERY = '(min-width: 1800px)';
export function useWide() {
  return React.useSyncExternalStore(
    (notify) => { const query = window.matchMedia(WIDE_QUERY); query.addEventListener('change', notify); return () => query.removeEventListener('change', notify); },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

export function PlaceDrawer({ place, name, status, canWrite, onClose }: { place: AdminPlace; name: string; status: React.ReactNode; canWrite: boolean; onClose: () => void }) {
  const copy = useDashboardCopy();
  const { lang, pick } = useDashboardLang();
  const [failed, setFailed] = React.useState<string | null>(null);
  const closer = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { closer.current?.focus(); }, [place.id]);
  const cover = placeCover(place);
  const state = placePublicState(place);
  const city = place.city ? pick(place.city.name, place.city.nameEn) : '—';
  const category = place.category ? pick(place.category.nameAr, place.category.nameEn) : '—';
  return <aside role="complementary" aria-label={`${copy('Place details')}: ${name}`} data-slot="place-drawer" onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
    className="hallmark print-hide fixed text-body bottom-0 end-0 top-14 z-30 hidden w-[360px] overflow-y-auto border-s border-line bg-card p-4 shadow-[0_0_24px_rgba(36,28,22,.08)] min-[1800px]:block">
    <div className="mb-3 flex items-start justify-between gap-2">
      <div className="min-w-0"><p dir="auto" className="text-title font-bold leading-6">{name}</p><div className="mt-1">{status}</div></div>
      <Button ref={closer} variant="quiet" iconOnly label={copy('Close')} icon={<X aria-hidden="true" />} onClick={onClose} />
    </div>
    <Image src={cover && failed !== cover ? cover : '/place-cover-placeholder.svg'} alt="" width={328} height={184} unoptimized onError={() => setFailed(cover)} className="mb-3 aspect-[16/9] w-full rounded-xl object-cover" />
    {state.reason && <p className="mb-3 text-body text-hm-secondary">{copy(state.reason)}</p>}
    <Group>
      <Row label={copy('Owner')}>{place.subscriber ? <Link className="hm-link" href={`/dashboard/money/owners/${place.subscriber.id}`}>{place.subscriber.name}</Link> : '—'}</Row>
      <Row label={copy('City')}>{city} · {category}</Row>
      <Row label={copy('Price')}>{place.priceRange ? priceBandLabel(place.priceRange, lang) : '—'}</Row>
      <Row label={copy('Slug')}><span dir="ltr" className="break-all">{place.slug}</span></Row>
      <Row label={copy('Last edited')}>{dashboardDate(place.updatedAt, lang)}</Row>
    </Group>
    <ButtonLink className="mt-3" href={`/dashboard/places/${place.id}`} variant="soft">{copy(canWrite ? 'Open place to edit' : 'Open place')}</ButtonLink>
  </aside>;
}
