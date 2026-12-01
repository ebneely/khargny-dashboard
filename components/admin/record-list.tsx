'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { EmptyState, ErrorState } from '@/components/hallmark/feedback';
import { Picker } from '@/components/hallmark/picker';
import { Pager } from './pager';
import { useDashboardCopy } from './dashboard-text';
import { listOffset, matchesRecord } from '@/lib/record-list';

const ListOwner = React.createContext(false);

export function RecordRow({ children, actions, align = 'start' }: { align?: 'start' | 'center'; children: React.ReactNode; actions?: React.ReactNode }) {
  return <div data-slot="record-row" className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 ${align === 'center' ? 'items-center' : 'items-start'}`}><div className="min-w-0">{children}</div><div className={`justify-self-end ${align === 'center' ? 'self-center' : 'self-start'}`}>{actions}</div></div>;
}

/** The search pill of every list: 32 px, hugs about 28ch, placeholder says what to do (no dots). */
export function SearchPill({ label, value, onChange, className }: { label: string; value: string; onChange: (value: string) => void; className?: string }) {
  const copy = useDashboardCopy();
  return <label data-slot="search-pill" className={`relative inline-flex h-8 w-[28ch] max-w-full items-center gap-1.5 rounded-full bg-fill ps-3 pe-3 text-body transition-shadow hover:bg-fill-strong focus-within:shadow-[inset_0_0_0_1.5px_var(--tint)] ${className ?? ''}`}>
    <Search className="size-3.5 shrink-0 text-tertiary" aria-hidden="true" />
    <input data-ro-allow="true" type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={copy(label)} aria-label={copy(label)} className="min-w-0 flex-1 bg-transparent text-label outline-none focus-visible:outline-none! placeholder:text-tertiary" />
  </label>;
}

/** First load: rows shaped like the list's rows (never a spinner, never blank). */
export function ListSkeleton({ rows = 6, rowClassName = 'h-11' }: { rows?: number; rowClassName?: string }) {
  const copy = useDashboardCopy();
  return <div role="status" aria-busy="true" className="space-y-1.5"><span className="sr-only">{copy('Loading…')}</span>{Array.from({ length: rows }, (_, index) => <div key={index} className={`animate-pulse rounded-xl bg-grouped motion-reduce:animate-none ${rowClassName}`} style={{ opacity: 1 - index * 0.1 }} />)}</div>;
}

/** The filter or search caused an empty list: say so and offer the way back. */
export function ListNoResults({ onClear }: { onClear: () => void }) {
  const copy = useDashboardCopy();
  return <EmptyState title={copy('No results')} body={copy('Nothing matches this search or these filters.')} action={<Button size="sm" variant="soft" data-ro-allow="true" onClick={onClear}>{copy('Clear filters')}</Button>} />;
}

export function ListError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const copy = useDashboardCopy();
  return <ErrorState message={copy(message)} retryLabel={copy('Try again')} onRetry={onRetry} />;
}

export function useListAddress(scope: string) {
  const params = useSearchParams();
  const key = (name: string) => `${scope}-${name}`;
  const get = (name: string, fallback = '') => params.get(key(name)) ?? fallback;
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key(name), value); else next.delete(key(name));
    if (name !== 'skip') next.delete(key('skip'));
    window.history.replaceState(null, '', `${window.location.pathname}?${next}${window.location.hash}`);
  };
  const requestedLimit = Number(get('limit', '10'));
  return { get, change, query: get('q'), skip: listOffset(get('skip')), limit: [10, 20, 50].includes(requestedLimit) ? requestedLimit : 10 };
}

export type ListAddress = ReturnType<typeof useListAddress>;
/** The choice's NAME for the pill prefix, by filter key; the value then reads "Any" or the chosen option. */
const FILTER_NAMES: Record<string, string> = { city: 'City', status: 'Status', visibility: 'Status', state: 'State', role: 'Role', result: 'Result', place: 'Place', method: 'Payment method', kind: 'Type', source: 'Source', badge: 'Badge', family: 'Badge family', enabled: 'Badge state', held: 'Badge state', activity: 'Activity', age: 'Waiting time', consent: 'Consent', delivery: 'Delivery', eligible: 'Preview result', expiry: 'Expiry', found: 'Outcome', group: 'Keyword group', kyc: 'Lister', level: 'Level', link: 'Link', renewal: 'Renewal timing', placement: 'Placement' };
export function filterName(filter: { key: string; label: string; name?: string }) {
  return filter.name ?? FILTER_NAMES[filter.key] ?? filter.label.replace(/^(All|Any) /, '').replace(/^./, (letter) => letter.toUpperCase());
}
export type RecordFilter<T> = { key: string; label: string; /** Names the choice in the pill; default: from the key. */ name?: string; options: { value: string; label: string; icon?: React.ReactNode }[]; value: (record: T) => string; defaultValue?: string; matches?: (record: T, selected: string) => boolean };

export function RecordList<T>(props: {
  scope: string; records: T[]; searchText: (record: T) => string;
  filters?: RecordFilter<T>[]; render: (records: T[]) => React.ReactNode;
  layout?: 'rows' | 'groups';
  empty?: string; address?: ListAddress; total?: number; unfilteredTotal?: number; busy?: boolean; renderWhenEmpty?: boolean;
}) {
  return <React.Suspense fallback={<div className="h-24 animate-pulse rounded bg-muted" />}><RecordListContent {...props} /></React.Suspense>;
}

function RecordListContent<T>({ scope, records, searchText, filters = [], render, empty = 'Nothing here yet.', address, total, unfilteredTotal, busy, renderWhenEmpty, layout = 'rows' }: React.ComponentProps<typeof RecordList<T>>) {
  const nested = React.useContext(ListOwner);
  if (nested) throw new Error('record-list-nested: independent lists must be sibling groups');
  const local = useListAddress(scope);
  const state = address ?? local;
  const copy = useDashboardCopy();
  const selectedFilter = (filter: RecordFilter<T>) => filter.options.some((option) => option.value === state.get(filter.key)) ? state.get(filter.key) : filter.defaultValue ?? '';
  const [knownTotal, setKnownTotal] = React.useState<{ scope: string; total: number } | null>(null);
  const observedTotal = unfilteredTotal ?? (total === undefined ? records.length : !state.query && filters.every(filter => !selectedFilter(filter)) ? total : undefined);
  if (!busy && observedTotal !== undefined && (knownTotal?.scope !== scope || knownTotal.total !== observedTotal)) setKnownTotal({ scope, total: observedTotal });
  const unfilteredCount = observedTotal ?? (knownTotal?.scope === scope ? knownTotal.total : undefined);
  const showControls = Boolean(busy) || unfilteredCount === undefined || unfilteredCount > 10;
  const filtered = total === undefined ? records.filter((record) => matchesRecord(searchText(record), state.query) && filters.every((filter) => !selectedFilter(filter) || (filter.matches ? filter.matches(record, selectedFilter(filter)) : filter.value(record) === selectedFilter(filter)))) : records;
  const count = total ?? filtered.length;
  const skip = total === undefined ? Math.min(state.skip, Math.max(0, Math.floor((count - 1) / state.limit) * state.limit)) : state.skip;
  const visible = total === undefined ? filtered.slice(skip, skip + state.limit) : filtered;
  const content = (visible.length > 0 || renderWhenEmpty) && render(visible);
  const anyActive = Boolean(state.query) || filters.some((filter) => Boolean(selectedFilter(filter)) && selectedFilter(filter) !== filter.defaultValue);
  const clear = () => { state.change('q', ''); filters.forEach((filter) => state.change(filter.key, filter.defaultValue ?? '')); };
  const controls = <>{showControls && <div data-slot="list-filters" className="print-hide flex flex-wrap items-center gap-2"><SearchPill label="Search records" value={state.query} onChange={(value) => state.change('q', value)} />{filters.map((filter) => <Picker key={filter.key} prefix={copy(filterName(filter))} label={copy(filter.label)} value={selectedFilter(filter) || 'all'} onChange={(value) => state.change(filter.key, value === 'all' ? '' : value)} options={(filter.defaultValue ? filter.options : [{ value: 'all', label: 'Any' }, ...filter.options]).map((option) => ({ value: option.value, label: copy(option.label) }))} />)}</div>}{busy ? <ListSkeleton rows={4} /> : !visible.length && (anyActive ? <ListNoResults onClear={clear} /> : <EmptyState title={copy(empty)} body={copy('Items appear here as soon as there is something to list.')} />)}</>;
  const navigation = <Pager skip={skip} pageSize={state.limit} total={count} count={visible.length} busy={busy} pageSizes={[10, 20, 50]} onPageSizeChange={(size) => state.change('limit', String(size))} onPrevious={() => state.change('skip', String(Math.max(0, skip - state.limit)))} onNext={() => state.change('skip', String(skip + state.limit))} />;
  const attributes = { 'data-slot': 'record-list', 'data-scope': scope, 'data-query': state.query, 'data-total': count, 'data-unfiltered-total': unfilteredCount, 'data-controls': showControls ? 'full' : 'compact', 'data-skip': skip, 'data-limit': state.limit, 'aria-busy': Boolean(busy) };
  if (layout === 'groups') return <div data-slot="record-collection" data-scope={scope} className="min-w-0"><section {...attributes} className="min-w-0 space-y-3">{controls}{!busy && content && <div data-slot="record-groups" data-scope={scope} className="space-y-6">{content}</div>}{navigation}</section></div>;
  return <section {...attributes} className="min-w-0 space-y-3">{controls}{!busy && <ListOwner.Provider value={true}>{content}</ListOwner.Provider>}{navigation}</section>;
}
