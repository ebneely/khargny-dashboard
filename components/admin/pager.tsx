'use client';

import { localeFor } from '@/lib/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/hallmark/button';
import { Picker } from '@/components/hallmark/picker';
import { useOptionalDashboardLang } from '@/lib/dashboard-lang';
import { translateDashboardCopy } from '@/lib/dashboard-copy';

export function pageRange(skip: number, pageSize: number, total: number, count = pageSize) {
  return { start: total === 0 || count === 0 ? 0 : Math.min(skip + 1, total), end: count === 0 ? 0 : Math.min(skip + count, total), total };
}

export function Pager({ skip, pageSize, total, count, onPrevious, onNext, previousDisabled, nextDisabled, busy, error, pageSizes, onPageSizeChange }: {
  skip: number;
  pageSize: number;
  total?: number;
  count?: number;
  onPrevious: () => void;
  onNext: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  busy?: boolean;
  error?: boolean;
  pageSizes?: number[];
  onPageSizeChange?: (size: number) => void;
}) {
  const lang = useOptionalDashboardLang()?.lang ?? 'en';
  const text = (value: string) => translateDashboardCopy(value, lang);
  const range = pageRange(skip, pageSize, total ?? skip + (count ?? pageSize), count);
  const number = (value: number) => value.toLocaleString(localeFor(lang));
  const PreviousIcon = lang === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = lang === 'ar' ? ChevronLeft : ChevronRight;
  if (total !== undefined && total <= Math.min(...(pageSizes?.length ? pageSizes : [10])) && !busy && !error) return <p data-slot="list-count" data-total={total} aria-live="polite" aria-atomic="true" className="py-3 text-sm tabular-nums text-muted-foreground">{text('Records')}: {number(total)}</p>;
  const previousOff = busy || (previousDisabled ?? skip === 0);
  const nextOff = busy || error || (nextDisabled ?? skip + pageSize >= (total ?? skip + pageSize));
  // A disabled pill never shows a tooltip by itself, so the reason sits on its wrapper.
  const reason = (off: boolean, last: string) => off ? (busy ? text('Loading results') : error ? text('Could not load results') : text(last)) : undefined;
  return <nav data-total={total} data-slot="pager" aria-label={text('Pagination')} className="print-hide flex flex-wrap items-center justify-between gap-3 border-t border-line py-3">
    <p className="text-body tabular-nums text-hm-secondary" aria-live="polite" aria-atomic="true">{busy || error ? text('Waiting for results') : `${number(range.start)} ${text('to')} ${number(range.end)}${total === undefined ? '' : ' ' + text('of') + ' ' + number(total)}`}</p>
    <div className="flex flex-wrap items-center gap-2">
      {pageSizes && onPageSizeChange && <Picker prefix={text('Rows')} label={text('Rows per page')} value={String(pageSize)} onChange={(value) => onPageSizeChange(Number(value))} options={pageSizes.map((size) => ({ value: String(size), label: number(size) }))} />}
      <span title={reason(previousOff, 'You are on the first page')}><Button data-ro-allow="true" variant="soft" className="disabled:pointer-events-none" disabled={previousOff} onClick={onPrevious} aria-label={text('Previous page')} icon={<PreviousIcon aria-hidden="true" />}>{text('Previous')}</Button></span>
      <span title={reason(nextOff, 'You are on the last page')}><Button data-ro-allow="true" variant="soft" className="disabled:pointer-events-none" disabled={nextOff} onClick={onNext} aria-label={text('Next page')} icon={<NextIcon aria-hidden="true" />}>{text('Next')}</Button></span>
    </div>
  </nav>;
}
