'use client';
// ONE picker for every choice that is not a Segmented (vimpeccable §1c): a compact pill that hugs its
// value, with `prefix` naming the choice inside it («الماركة · كل الماركات») instead of a label row.
// Tapping it morphs the pill's own surface into a glass sheet right where it sits (motion layoutId,
// inside a LayoutGroup per picker): the sheet is portalled at the pill's position (fixed, measured from
// the pill's rect, aligned to its start edge in RTL and LTR, 272–352 px wide, clamped 8 px from the
// screen edge). It opens below, or above when below has < 260 px and above has more. One critically
// damped spring (bounce 0, duration .38) both directions, so a tap mid-flight reverses it; the radius
// animates 999 → 20 and the content fades and unblurs in 80 ms later.
// Close: choosing, Esc, a tap outside, scrolling or resizing the page; focus returns to the pill.
// Arrow keys move between options. Reduced motion: no morph, a short fade.
import * as React from 'react';
import { createPortal } from 'react-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useKitCopy } from './kit-text';
import { cn } from '@/lib/utils';

const SPRING = { type: 'spring', bounce: 0, duration: 0.38 } as const;
const CONTENT = { type: 'spring', bounce: 0, duration: 0.25, delay: 0.08 } as const;

export type PickOption = { value: string; label: string; hint?: React.ReactNode; disabled?: boolean };

type SheetRect = { top: number; left: number; width: number; above: boolean; maxHeight: number };

export function Picker({
  id,
  prefix,
  value,
  onChange,
  options,
  label,
  searchable,
  searchPlaceholder,
  className,
}: {
  id?: string;
  /** Names the choice inside the pill («الماركة · كل الماركات»); also the sheet's title. */
  prefix: string;
  value: string | null;
  onChange: (value: string) => void;
  options: PickOption[];
  /** Accessible name for the pill. */
  label: string;
  /** Search pill inside the sheet; default: on when there are more than 7 options. */
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
}) {
  const auto = React.useId();
  const pid = id ?? auto;
  const sid = `${pid}-surface`;
  const t = useKitCopy();
  const reduce = useReducedMotion();
  const pill = React.useRef<HTMLButtonElement>(null);
  const sheet = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [rect, setRect] = React.useState<SheetRect | null>(null);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(0);
  const search = searchable ?? options.length > 7;
  const folded = query.trim().toLowerCase();
  const filtered = folded ? options.filter((o) => o.label.toLowerCase().includes(folded)) : options;
  const current = options.find((o) => o.value === value);

  const measure = (): SheetRect => {
    const box = pill.current!.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(352, Math.max(272, vw - 16));
    const below = vh - box.bottom;
    const above = box.top;
    const goAbove = below < 260 && above > below;
    const left = Math.min(Math.max(8, (rtl() ? box.right - width : box.left)), vw - width - 8);
    return goAbove
      ? { top: 8, left, width, above: true, maxHeight: Math.max(160, above - 14) }
      : { top: box.bottom + 6, left, width, above: false, maxHeight: Math.max(160, below - 14) };
  };

  const close = () => setOpen(false);
  const rtl = () => typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

  const choose = (option: PickOption) => {
    onChange(option.value);
    close();
  };

  // Open: measure the pill once; the sheet keeps that position (scrolling or resizing closes instead).
  const openNow = () => {
    setRect(measure());
    setQuery('');
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  // Focus starts in the sheet (the search when there is one), and returns to the pill on close.
  React.useEffect(() => {
    if (!open) return;
    const trigger = pill.current;
    const focusable = sheet.current?.querySelector<HTMLElement>('input, [role="option"]');
    focusable?.focus();
    const shut = () => setOpen(false);
    const onPointerDown = (event: PointerEvent) => {
      if (!sheet.current?.contains(event.target as Node) && !pill.current?.contains(event.target as Node)) shut();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); shut(); }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', shut, true);
      window.removeEventListener('resize', shut);
      trigger?.focus();
    };
  }, [open]);

  const onSheetKeyDown = (event: React.KeyboardEvent) => {
    const enabled = filtered.filter((o) => !o.disabled);
    const at = enabled.findIndex((o) => o.value === filtered[active]?.value);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!enabled.length) return;
      const next = event.key === 'ArrowDown' ? (at + 1) % enabled.length : (at - 1 + enabled.length) % enabled.length;
      setActive(filtered.indexOf(enabled[next]));
      sheet.current?.querySelectorAll<HTMLElement>('[role="option"]')[filtered.indexOf(enabled[next])]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(filtered.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      const option = filtered[active];
      if (option && !option.disabled) { event.preventDefault(); choose(option); }
    }
  };

  const trigger = (
    <button
      ref={pill}
      id={pid}
      type="button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-label={label}
      title={label}
      onClick={() => (open ? close() : openNow())}
      className={cn('group relative inline-flex h-8 w-fit shrink-0 select-none items-center gap-1 rounded-full ps-3 pe-2 text-body font-medium leading-none transition-transform active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:opacity-45 pointer-coarse:h-11', className)}
    >
      {/* The pill's surface; opening hands it to the sheet (motion layoutId morphs between the two).
          Reduced motion: a static fill instead — no morph, the sheet only fades. */}
      {reduce ? (
        <span className="absolute inset-0 rounded-full bg-fill group-hover:bg-fill-strong" aria-hidden />
      ) : (
        !open && <motion.span layoutId={sid} transition={SPRING} className="absolute inset-0 rounded-full bg-fill group-hover:bg-fill-strong" aria-hidden />
      )}
      <span className="relative z-[1] inline-flex min-w-0 items-center gap-1 whitespace-nowrap">
        <span className="text-tertiary">{prefix}</span>
        <span className="text-tertiary" aria-hidden>·</span>
        <span className="truncate text-label">{current?.label ?? t('Choose')}</span>
      </span>
      <ChevronDown className="relative z-[1] size-3.5 shrink-0 text-tertiary" aria-hidden />
    </button>
  );

  const sheetBody = rect && open && (
    <div
      ref={sheet}
      role="listbox"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onSheetKeyDown}
      style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, maxHeight: rect.maxHeight }}
      className={cn('hm-glass z-50 flex flex-col overflow-hidden rounded-[20px] text-label outline-none', rect.above ? 'origin-bottom' : 'origin-top')}
    >
      {!reduce && (
        <motion.div
          layoutId={sid}
          transition={SPRING}
          style={{ borderRadius: 20 }}
          className="absolute inset-0 bg-[var(--pop)]"
          aria-hidden
        />
      )}
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, filter: 'blur(4px)' }} animate={reduce ? { opacity: 1 } : { opacity: 1, filter: 'blur(0px)' }} transition={CONTENT} className="relative flex min-h-0 flex-col gap-2 p-2">
        <p className="px-2 pt-1 text-meta font-semibold text-tertiary">{prefix}</p>
        {search && (
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-2 size-4 text-tertiary" aria-hidden />
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              placeholder={searchPlaceholder ?? t('Search')}
              autoComplete="off"
              dir="auto"
              className="hm-field h-8 w-full ps-9 text-body"
            />
          </div>
        )}
        <div className="hm-scroll-thin hm-grp min-h-0 flex-1 overflow-y-auto">
          {filtered.length === 0 && <p className="px-3 py-3 text-body text-tertiary">{t('Nothing matches.')}</p>}
          {filtered.map((option, index) => {
            const selected = option.value === value;
            return (
              <div
                key={option.value}
                role="option"
                aria-selected={selected}
                aria-disabled={option.disabled || undefined}
                tabIndex={index === active ? 0 : -1}
                onClick={() => !option.disabled && choose(option)}
                onMouseMove={() => setActive(index)}
                className={cn(
                  'flex min-h-9 cursor-pointer items-center gap-2 px-3 text-body outline-none',
                  index === active && 'bg-fill-strong',
                  selected && 'font-semibold',
                  option.disabled && 'cursor-default opacity-45',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.hint && <span className="hm-meta shrink-0">{option.hint}</span>}
                {selected && <Check aria-hidden className="size-4 shrink-0 text-tint-text" />}
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );

  return (
    <LayoutGroup id={pid}>
      {trigger}
      {typeof document !== 'undefined' && createPortal(sheetBody, document.body)}
    </LayoutGroup>
  );
}
