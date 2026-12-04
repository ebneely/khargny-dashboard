'use client';

import { placeStatusFilters, canDeactivatePlace, placePublicState } from '@/lib/place-public-state';
import { ListError, ListNoResults, ListSkeleton, SearchPill, useListAddress } from '@/components/admin/record-list';
import { PlaceBulkStatus } from '@/components/admin/place-bulk-status';
import type { AdminPlace } from '@/lib/api/types';
import { placeCover } from '@/lib/place-list';
import { useDashboardCopy } from '@/components/admin/dashboard-text';
import { PageActions } from '@/components/admin/page-actions';
import { DashboardText } from '@/components/admin/dashboard-text';
import { Pager } from '@/components/admin/pager';
import { PlaceOwnerFilter } from '@/components/admin/place-owner-filter';
import { useState } from 'react';
import { frameStyle, type PhotoFocus } from '@/lib/photo-frame';
import Image from 'next/image';
import Link from '@/components/lang-link';
import { useSearchParams, usePathname } from 'next/navigation';
import { Plus, Trash2, RotateCcw, Pencil, ExternalLink, MoreHorizontal } from 'lucide-react';
import { Button, ButtonLink } from '@/components/hallmark/button';
import { Chip, type Tone } from '@/components/hallmark/chip';
import { Checkbox } from '@/components/hallmark/controls';
import { EmptyState } from '@/components/hallmark/feedback';
import { Menu, type MenuEntry } from '@/components/hallmark/menu';
import { Picker } from '@/components/hallmark/picker';
import { PageHeader } from '@/components/hallmark/list';
import { PlaceDrawer, useWide } from '@/components/admin/place-drawer';
import { dashboardDate } from '@/lib/dashboard-date';
import { Segmented } from '@/components/hallmark/segmented';
import { useAdminPlaces } from '@/lib/api/hooks/use-admin-places';
import { useAdminCities } from '@/lib/api/hooks/use-admin-cities';
import { useAdminCategories } from '@/lib/api/hooks/use-admin-categories';
import { useDashboardLang } from '@/lib/dashboard-lang';
import { useRouter } from '@/lib/dash-router';
import { priceBandLabel } from '@/lib/price-bands';
import { useCurrentSession } from '@/lib/api/hooks/use-current-session';
import { PlaceDeleteDialog } from '@/components/admin/place-delete-dialog';
import { PlaceRestoreDialog } from '@/components/admin/place-restore-dialog';
import { useWindowCaption } from '@/components/admin/analytics/window-switch';
import { usePeople, usePeopleCaption } from '@/components/admin/people-switch';
import { moveText, pickMode, rankText, repeatTimes, type PeopleMode } from '@/lib/people';
import type { PeopleMetric } from '@/lib/api/people';

const HYPE_WINDOWS = ['live', '24h', '7d', '30d', 'all'] as const;


/** Name in the chosen language, falling back to the other so a cell is never blank. */
function pickName(ar: string | null | undefined, en: string | null | undefined, lang: 'en' | 'ar'): string {
  const a = ar?.trim() || '';
  const e = en?.trim() || '';
  return (lang === 'ar' ? a || e : e || a) || '—';
}

const PUBLIC_SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.5argny.com';

/** The public page for a place, or null when we lack the city slug to build one. */
function publicUrl(place: { slug: string; city?: { slug?: string } }): string | null {
  const citySlug = place.city?.slug;
  if (!citySlug || !place.slug) return null;
  return `${PUBLIC_SITE}/explorer/${citySlug}/${place.slug}`;
}

const PERIODS = [{ value: 'live', label: 'Live now' }, { value: '24h', label: '24 h' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: 'all', label: 'All time' }];
const AUDIENCES: { value: PeopleMode; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'people', label: 'People' }, { value: 'new', label: 'New' }, { value: 'returning', label: 'Returning' }];

/** The one-line row: the same widths in the header and in every row, so the columns line up. Wide columns appear as the window grows. */
const COL = {
  city: 'hidden w-36 shrink-0 lg:block',
  owner: 'hidden w-[6.5rem] shrink-0 min-[1360px]:block',
  price: 'hidden w-[6.75rem] shrink-0 min-[1360px]:block',
  status: 'hidden w-[6.5rem] shrink-0 sm:block min-[1280px]:w-[12.5rem]',
  hype: 'hidden w-28 shrink-0 lg:block',
  num: 'hidden w-[3.25rem] shrink-0 text-end tabular-nums lg:block',
  taps: 'hidden w-[4.75rem] shrink-0 text-end tabular-nums lg:block',
  slug: 'hidden w-36 shrink-0 min-[1800px]:block',
  edited: 'hidden w-28 shrink-0 min-[1800px]:block',
  actions: 'flex w-16 shrink-0 items-center justify-end gap-1',
};

const STATUS_TONE: Record<string, Tone> = { live: 'malachite', paused: 'amber', draft: 'basalt', inactive: 'basalt', deleted: 'carnelian' };
// Static class names (Tailwind cannot see built ones): the status word on a phone, where the chip column is gone.
const STATUS_TEXT: Record<string, string> = { malachite: 'text-malachite', amber: 'text-amber', basalt: 'text-basalt', carnelian: 'text-carnelian' };

/** The 32 px photo with the photo count as a small badge on its corner (0 shows too: a place with none needs one). */
function PlacePhoto({ src, count, label, focus }: { src: string | null; count: number | null | undefined; label: string; focus?: PhotoFocus }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <span className="relative inline-flex size-8 shrink-0">
    {/* Row 11: a framed cover zooms inside its own clipped box; an unframed one renders exactly as before. */}
    <span className={focus && src && failed !== src ? 'block size-8 overflow-hidden rounded-lg' : 'contents'}><Image src={src && failed !== src ? src : '/place-cover-placeholder.svg'} alt="" width={32} height={32} loading="lazy" decoding="async" unoptimized className="size-8 rounded-lg object-cover" style={src && failed !== src ? frameStyle(focus) : undefined} onError={() => setFailed(src ?? null)} /></span>
    <span className="absolute -bottom-1 -end-1.5 grid min-w-4 place-items-center rounded-full bg-content px-1 text-[0.625rem] font-semibold leading-4 tabular-nums text-hm-secondary shadow-[0_0_0_1px_var(--line)]" title={label}><span className="sr-only">{label}</span><span aria-hidden>{count ?? 0}</span></span>
  </span>;
}

export default function PlacesPage() {
  const address = useListAddress('places');
  const copy = useDashboardCopy();
  const PAGE_SIZE = address.limit;
  const sortBy = address.get('sort');
  // Team-only hype score per row, in the window chosen beside the list (default 30 days).
  const params = useSearchParams(); // the period writes the shared `window`, not a list-scoped key
  const pathname = usePathname();
  const router = useRouter();
  const hypeWindow = HYPE_WINDOWS.find((w) => w === params.get('window')) ?? '30d';
  const filterKey = JSON.stringify([address.query, address.get('status'), address.get('city'), address.get('category'), address.get('media'), address.get('owner'), sortBy, hypeWindow]);
  const [selection, setSelection] = useState<{ key: string; records: AdminPlace[] }>({ key: '', records: [] });
  if (selection.key !== filterKey) setSelection({ key: filterKey, records: [] });
  const selected = selection.key === filterKey ? selection.records : [];
  const [bulkBusy, setBulkBusy] = useState(false);
  const select = (place: AdminPlace, checked: boolean) => setSelection(current => { const records = current.key === filterKey ? current.records : []; return { key: filterKey, records: checked ? [...records.filter(row => row.id !== place.id), place].slice(0, 100) : records.filter(row => row.id !== place.id) }; });
  const search = address.get('q', '');
  const setSearch = (value: string) => address.change('q', value);
  // Name column follows the GLOBAL dashboard language toggle (in the header), not a
  // per-page one — the local EN/ع toggle here was a duplicate of it.
  const { lang } = useDashboardLang();
  const statusFilter = address.get('status', 'all');
  const setStatusFilter = (value: string) => address.change('status', value);
  const cityFilter = address.get('city', 'all');
  const setCityFilter = (value: string) => address.change('city', value);
  const categoryFilter = address.get('category', 'all');
  const setCategoryFilter = (value: string) => address.change('category', value);
  const mediaFilter = address.get('media', 'all');
  const setMediaFilter = (value: string) => address.change('media', value);
  const ownerFilter = address.get('owner', 'all');
  const setOwnerFilter = (value: string) => address.change('owner', value);
  const page = Math.floor(address.skip / PAGE_SIZE);
  const setPage = (next: number | ((current: number) => number)) => address.change('skip', String(Math.max(0, typeof next === 'function' ? next(page) : next) * PAGE_SIZE));

  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{ id: string; name: string } | null>(null);

  // Filter options. Cities and categories are small, fixed lists, so one fetch each.
  const { data: cityData } = useAdminCities({ limit: 100 });
  const { data: categoryData } = useAdminCategories();

  const { data, isLoading, isError, refetch } = useAdminPlaces({
    sortBy: sortBy === 'likes' || sortBy === 'hype' ? sortBy : undefined,
    window: hypeWindow,
    subscriberId: ownerFilter === 'all' ? undefined : ownerFilter,
    search: search || undefined,
    ...placeStatusFilters(statusFilter, mediaFilter),
    cityId: cityFilter === 'all' ? undefined : cityFilter,
    categoryId: categoryFilter === 'all' ? undefined : categoryFilter,
    skip: page * PAGE_SIZE,
    limit: PAGE_SIZE,
  });
  const { data: session } = useCurrentSession();
  const isSuperadmin = session?.user.role === 'super_admin';
  const canWrite = isSuperadmin || session?.user.role === 'admin';

  const visibleItems = (() => {
    const items = data?.items ?? [];
    if (statusFilter !== 'deleted') return items;
    return items.filter((p) => p.deletedAt != null);
  })();

  // Decision 0009: the list's counts are 30-day sums (everything for All time), so the people are too.
  const [mode, setMode] = useState<PeopleMode>('all');
  const people = usePeople(hypeWindow === 'all' ? 'all' : '30d', visibleItems.map((p) => p.id), mode !== 'all');
  const windowCaption = useWindowCaption(true);
  const peopleCaption = usePeopleCaption(mode, people.data?.webEstimated);
  const shown = (place: AdminPlace, metric: 'likes' | 'saves' | 'views' | 'goes') => {
    const all = place.counts?.[metric] ?? 0;
    const value = pickMode(all, people.data?.items[place.id]?.[metric as PeopleMetric], mode);
    return value === null ? '—' : value.toLocaleString('en-US');
  };
  const repeatOf = (place: AdminPlace, metric: 'likes' | 'saves' | 'views' | 'goes') =>
    mode === 'all' ? null : repeatTimes(place.counts?.[metric] ?? 0, people.data?.items[place.id]?.[metric as PeopleMetric]?.people ?? 0);

  const setWindow = (next: string) => {
    const query = new URLSearchParams(window.location.search);
    query.set('window', next); query.delete('period'); query.delete('from'); query.delete('to');
    for (const key of Array.from(query.keys())) if (key.endsWith('-skip')) query.delete(key);
    window.history.replaceState(null, '', `${pathname}?${query}`);
  };
  const clearFilters = () => { setSearch(''); setStatusFilter('all'); setCityFilter('all'); setCategoryFilter('all'); setMediaFilter('all'); setOwnerFilter('all'); setPage(0); };
  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;
  const hasActiveFilters =
    search !== '' || statusFilter !== 'all' || cityFilter !== 'all' ||
    categoryFilter !== 'all' || mediaFilter !== 'all' || ownerFilter !== 'all';

  const wide = useWide();
  const [openedId, setOpenedId] = useState<string | null>(null);
  const opened = visibleItems.find((place) => place.id === openedId) ?? null;
  const drawerOpen = wide && opened !== null; // slug and last edited move into the drawer so the name keeps its room
  const nameOf = (place: AdminPlace) => pickName(place.name, place.nameEn, lang);
  const secondaryName = (place: AdminPlace) => {
    const other = (lang === 'ar' ? place.nameEn : place.name)?.trim();
    return other && other.toLocaleLowerCase() !== nameOf(place).toLocaleLowerCase() ? other : '';
  };
  const statusOf = (place: AdminPlace) => {
    const state = placePublicState(place);
    const label = state.label === 'Visibility unavailable' ? '—' : state.tone === 'paused' && state.reason === 'Missing required details' ? copy('Hidden · missing details') : copy(state.label);
    return { label, tone: STATUS_TONE[state.tone] ?? 'basalt', sentence: copy(state.sentence) };
  };
  const statusChip = (place: AdminPlace) => {
    const { label, tone, sentence } = statusOf(place);
    const short = label.split(' · ')[0];
    // Below 1280 px the column is narrow: show the first word, keep the full text as the accessible name and tooltip.
    return <Chip tone={tone} title={short === label ? sentence : `${label}: ${sentence}`} className="max-w-full"><span className="truncate max-[1279px]:sr-only" data-slot="place-state-label">{label}</span>{short !== label && <span aria-hidden="true" className="min-[1280px]:hidden">{short}</span>}</Chip>;
  };
  const moreActions = (place: AdminPlace): MenuEntry[] => {
    const deletedAt = place.deletedAt ?? null;
    const site = publicUrl(place);
    return [
      ...(site ? [{ label: copy('View on the site'), icon: <ExternalLink aria-hidden />, onSelect: () => { window.open(site, '_blank', 'noopener,noreferrer'); } }] : []),
      ...(canWrite ? [{ label: copy('Edit pricing'), icon: <Pencil aria-hidden />, onSelect: () => router.push(`/dashboard/places/${place.id}?tab=menu`) }] : []),
      ...(deletedAt && isSuperadmin ? [{ label: copy('Restore'), icon: <RotateCcw aria-hidden />, onSelect: () => setPendingRestore({ id: place.id, name: place.name }) }]
        : !deletedAt && canWrite ? ['separator' as const, { label: copy('Delete'), icon: <Trash2 aria-hidden />, danger: true, onSelect: () => setPendingDelete({ id: place.id, name: place.name }) }] : []),
    ];
  };
  const metric = (place: AdminPlace, key: 'likes' | 'saves' | 'views' | 'goes') => {
    const repeat = repeatOf(place, key);
    return <>{shown(place, key)}{repeat !== null && <span className="ms-1 text-meta text-tertiary" title={copy('Repeat')}>×{repeat}</span>}</>;
  };
  const allOnPage = visibleItems.length > 0 && visibleItems.every((place) => selected.some((row) => row.id === place.id));
  const head = (label: string, className: string) => <span className={`${className} truncate whitespace-nowrap`} title={copy(label)}><DashboardText>{label}</DashboardText></span>;

  return (
    <div className={`min-w-0 ${drawerOpen ? 'min-[1800px]:pe-[376px]' : ''}`}>
      <PageHeader title={<DashboardText>Places</DashboardText>} sub={<DashboardText>Every place on 5argny, hidden ones included.</DashboardText>}
        chips={!isLoading && !isError ? <Chip><span className="tabular-nums">{(data?.total ?? 0).toLocaleString('en-US')}</span> <DashboardText>places</DashboardText></Chip> : undefined}
        actions={<PageActions actions={[{ label: 'Add place', href: '/dashboard/places/new', icon: <Plus className="size-4" aria-hidden="true" />, traceId: '' }]} />} />

      {canWrite && <PlaceBulkStatus key={filterKey} selected={selected.map(place => place.id)} records={selected} disabled={isLoading || isError} onBusy={setBulkBusy} refresh={refetch} onSelection={ids => setSelection({ key: filterKey, records: selected.filter(place => ids.includes(place.id)) })} />}

      <div data-slot="places-toolbar" className="min-w-0 space-y-2">
        <div data-slot="places-toolbar-row" className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Segmented label={copy('Numbers window')} value={hypeWindow} onChange={setWindow} options={PERIODS.map((option) => ({ value: option.value, label: copy(option.label) }))} />
          <Segmented<PeopleMode> label={copy('Count')} value={mode} onChange={setMode} options={AUDIENCES.map((option) => ({ value: option.value, label: copy(option.label) }))} />
        </div>
        <div data-slot="places-filters" className="flex flex-wrap items-center gap-2">
          <SearchPill label="Search places" value={search} onChange={(value) => { setSearch(value); setPage(0); }} />
          <Picker prefix={copy('Order')} label={copy('Sort places')} value={sortBy || 'default'} onChange={value => address.change('sort', value === 'default' ? '' : value)} options={[{ value: 'default', label: copy('Default') }, { value: 'likes', label: copy('Most liked first') }, { value: 'hype', label: copy('Hype first') }]} />
          <Picker prefix={copy('Status')} label={copy('Any status')} value={statusFilter} onChange={(value) => { setStatusFilter(value); if (value === 'live' || value === 'not-shown') setMediaFilter('all'); setPage(0); }} options={[{ value: 'all', label: copy('Any') }, { value: 'live', label: copy('Live') }, { value: 'not-shown', label: copy('Hidden — incomplete') }, { value: 'active', label: copy('Any active place') }, { value: 'draft', label: copy('Draft') }, ...((data?.items ?? []).some(canDeactivatePlace) || statusFilter === 'inactive' ? [{ value: 'inactive', label: copy('Deactivated') }] : []), { value: 'deleted', label: copy('Deleted') }]} />
          <Picker prefix={copy('City')} label={copy('Any city')} value={cityFilter} onChange={(value) => { setCityFilter(value); setPage(0); }} options={[{ value: 'all', label: copy('Any') }, ...(cityData?.items ?? []).map((city) => ({ value: city.id, label: pickName(city.name, city.nameEn, lang) }))]} />
          <Picker prefix={copy('Activity')} label={copy('Any activity')} value={categoryFilter} onChange={(value) => { setCategoryFilter(value); setPage(0); }} options={[{ value: 'all', label: copy('Any') }, ...(categoryData ?? []).map((category) => ({ value: category.id, label: pickName(category.nameAr, category.nameEn, lang) }))]} />
          <PlaceOwnerFilter value={ownerFilter} onChange={(value) => { setOwnerFilter(value); setPage(0); }} />
          <Picker prefix={copy('Media')} label={copy('Any media')} value={mediaFilter} onChange={(value) => { setMediaFilter(value); setPage(0); }} options={[{ value: 'all', label: copy('Any') }, { value: 'with', label: copy('Has media') }, { value: 'without', label: copy('Needs media') }]} />
          {hasActiveFilters && <Button data-ro-allow="true" variant="quiet" size="sm" onClick={clearFilters}><DashboardText>Clear filters</DashboardText></Button>}
        </div>
        <div data-slot="places-toolbar-caption" className="max-w-[72ch] text-meta text-tertiary">{windowCaption}{peopleCaption ? <> · {peopleCaption}</> : null}</div>
      </div>

      <div className="mt-4 space-y-3">
        {isLoading ? <ListSkeleton rows={Math.min(PAGE_SIZE, 10)} />
          : isError ? <ListError message="Failed to load places" onRetry={() => { void refetch(); }} />
          : visibleItems.length > 0 ? (
            <>
              <div role="table" className="hm-grp min-w-0 overflow-hidden">
                <div role="row" className="flex items-center gap-2 px-3 py-2 text-meta font-medium text-tertiary">
                  <div data-place-field="identity" className="flex min-w-0 flex-1 items-center gap-2.5">
                    {canWrite && <Checkbox label={<span className="sr-only">{copy('Select all places on this page')}</span>} disabled={bulkBusy || isLoading || isError || selected.filter(row => !visibleItems.some(place => place.id === row.id)).length + visibleItems.length > 100} checked={allOnPage} onChange={(checked) => setSelection({ key: filterKey, records: checked ? [...selected.filter(row => !visibleItems.some(place => place.id === row.id)), ...visibleItems].slice(0, 100) : selected.filter(row => !visibleItems.some(place => place.id === row.id)) })} />}
                    <span className="truncate" title={copy('Name')}><DashboardText>Name</DashboardText></span>
                  </div>
                  {head('City', COL.city)}
                  {head('Owner', COL.owner)}
                  {head('Price', COL.price)}
                  {head('Status', COL.status)}
                  {head('Slug', drawerOpen ? 'hidden' : COL.slug)}{head('Last edited', drawerOpen ? 'hidden' : COL.edited)}
                  {head('Hype', COL.hype + ' text-end')}
                  {head('Likes', COL.num)}{head('Saves', COL.num)}{head('Views', COL.num)}{head('5argny taps', COL.taps)}
                  <span className={COL.actions} aria-hidden />
                </div>
                {visibleItems.map((place) => {
                  const name = nameOf(place);
                  const second = secondaryName(place);
                  const cityName = pickName(place.city?.name, place.city?.nameEn, lang);
                  const categoryName = pickName(place.category?.nameAr, place.category?.nameEn, lang);
                  const rank = place.hypeRank;
                  const status = statusOf(place);
                  return (
                    <div key={place.id} role="row" data-place-id={place.id} aria-selected={wide ? opened?.id === place.id : undefined} onClick={(event) => { if (wide && !(event.target as HTMLElement).closest('a, button, input, [role="menu"], [role="checkbox"], label')) setOpenedId(place.id); }}
                      className={`flex min-h-11 items-center gap-2 px-3 py-1 text-body transition-colors hover:bg-fill/50 min-[1800px]:cursor-pointer ${wide && opened?.id === place.id ? 'bg-fill/60' : ''}`}>
                      <div data-place-field="identity" className="flex min-w-0 flex-1 items-center gap-2.5">
                        {canWrite && <Checkbox label={<span className="sr-only">{`${copy('Select place')}: ${name}`}</span>} checked={selected.some(row => row.id === place.id)} disabled={bulkBusy || isLoading || isError || selected.length >= 100 && !selected.some(row => row.id === place.id)} onChange={(checked) => select(place, checked)} />}
                        <Link href={`/dashboard/places/${place.id}`} onClick={(event) => { if (wide && !event.metaKey && !event.ctrlKey && !event.shiftKey) { event.preventDefault(); setOpenedId(place.id); } }} className="flex min-w-0 flex-1 items-center gap-2.5" data-trace-id={`place-list-name-${place.id}`}>
                          <PlacePhoto src={placeCover(place)} focus={(place as { focus?: PhotoFocus }).focus ?? null} count={place._count?.images} label={`${copy('Photos')}: ${place._count?.images ?? 0}`} />
                          <span className="min-w-0 flex-1 leading-4">
                            <span className="block truncate font-semibold" title={name}>{name}</span>
                            {second && <span lang={lang === 'ar' ? 'en' : 'ar'} dir="auto" style={{ textAlign: lang === 'ar' ? 'right' : 'left' }} className="hidden truncate text-meta text-hm-secondary lg:block" title={second}>{second}</span>}
                            <span className="block truncate text-meta text-hm-secondary lg:hidden"><span className={`font-semibold sm:hidden ${STATUS_TEXT[status.tone]}`}>{status.label} · </span>{cityName} · {categoryName}</span>
                          </span>
                        </Link>
                      </div>
                      <div data-place-field="city" className={`${COL.city} truncate text-hm-secondary`} title={`${cityName} · ${categoryName}`}>{cityName} · {categoryName}</div>
                      <div data-place-field="owner" className={`${COL.owner} truncate text-hm-secondary`}>{place.subscriber ? <Link className="hm-link" title={place.subscriber.name} href={`/dashboard/money/owners/${place.subscriber.id}`}>{place.subscriber.name}</Link> : '—'}</div>
                      <div data-place-field="price" className={`${COL.price} truncate text-hm-secondary`}>{place.priceRange ? priceBandLabel(place.priceRange, lang) : '—'}</div>
                      <div data-place-field="status" className={COL.status}>{statusChip(place)}</div>
                      <div data-place-field="slug" className={`${drawerOpen ? 'hidden' : COL.slug} truncate text-hm-secondary`} dir="ltr" title={place.slug}>{place.slug}</div>
                      <div data-place-field="edited" className={`${drawerOpen ? 'hidden' : COL.edited} truncate text-hm-secondary`}>{dashboardDate(place.updatedAt, lang)}</div>
                      <div data-place-field="hype" className={COL.hype}>
                        {(place.hype || rank) ? <span className="flex items-center justify-end gap-1.5 tabular-nums"><span className="font-medium">{place.hype ?? 0}</span>{rank && <Chip tone="lapis" className="tabular-nums" title={[rankText(rank, copy('of'), copy('top')), moveText(rank.moved)].filter(Boolean).join(' · ')}>#{rank.rank.toLocaleString('en-US')} · {rank.topPercent}%</Chip>}</span> : null}
                      </div>
                      <div data-place-field="likes" className={`${COL.num} text-hm-secondary`}>{metric(place, 'likes')}</div>
                      <div data-place-field="saves" className={`${COL.num} text-hm-secondary`}>{metric(place, 'saves')}</div>
                      <div data-place-field="views" className={`${COL.num} text-hm-secondary`}>{metric(place, 'views')}</div>
                      <div data-place-field="directions" className={`${COL.taps} text-hm-secondary`}>{metric(place, 'goes')}</div>
                      <div data-place-field="actions" className={COL.actions}>
                        <ButtonLink href={`/dashboard/places/${place.id}`} variant="soft" size="sm" iconOnly icon={<Pencil aria-hidden />} label={`${copy(canWrite ? 'Edit' : 'View')}: ${name}`} data-trace-id={`place-list-edit-${place.id}`} />
                        {moreActions(place).length > 0 && <Menu label={`${copy('More actions')}: ${name}`} items={moreActions(place)} trigger={<Button variant="soft" size="sm" iconOnly icon={<MoreHorizontal aria-hidden />} label={`${copy('More actions')}: ${name}`} />} />}
                      </div>
                    </div>
                  );
                })}
              </div>

              <Pager pageSizes={[10, 20, 50]} onPageSizeChange={size => address.change('limit', String(size))} skip={page * PAGE_SIZE} pageSize={PAGE_SIZE} total={data?.total ?? 0} count={visibleItems.length} onPrevious={() => setPage((current) => Math.max(0, current - 1))} onNext={() => setPage((current) => current + 1)} nextDisabled={page >= totalPages - 1} />
            </>
          ) : statusFilter === 'deleted' ? <EmptyState title={copy('No deleted places.')} />
          : hasActiveFilters ? <ListNoResults onClear={clearFilters} />
          : <EmptyState title={copy('No places found')} />}
      </div>

      {wide && opened && <PlaceDrawer place={opened} name={nameOf(opened)} status={statusChip(opened)} canWrite={canWrite} onClose={() => setOpenedId(null)} />}
      <PlaceDeleteDialog
        placeId={pendingDelete?.id ?? null}
        placeName={pendingDelete?.name ?? null}
        open={pendingDelete !== null}
        onOpenChange={(o) => { if (!o) setPendingDelete(null); }}
        onDeleted={async () => { setPendingDelete(null); await refetch(); }}
      />
      <PlaceRestoreDialog
        placeId={pendingRestore?.id ?? null}
        placeName={pendingRestore?.name ?? null}
        open={pendingRestore !== null}
        onOpenChange={(o) => { if (!o) setPendingRestore(null); }}
        onRestored={async () => { setPendingRestore(null); await refetch(); }}
      />
    </div>
  );
}
