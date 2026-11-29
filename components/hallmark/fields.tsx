'use client';
// ONE field wrapper (label, hint, error), text input, text area, Select and person picker.
// Select and the person picker are Base UI primitives (animate-ui has no animated Select/Combobox), styled here.
// Ported from E:\GE\ge_ticker\web\src\components\ui\fields.tsx (next-intl → the dashboard copy map; UserRef → KitUser).
import * as React from 'react';
import { Select as S } from '@base-ui/react/select';
import { Combobox as C } from '@base-ui/react/combobox';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useKitCopy } from './kit-text';
import type { KitUser } from './kit-types';
import { cn } from '@/lib/utils';
import { Avatar } from './avatar';

export function Field({ label, hint, error, required, children, htmlFor, className, optional }: { label: React.ReactNode; hint?: React.ReactNode; error?: string; required?: boolean; optional?: boolean; children: React.ReactNode; htmlFor?: string; className?: string }) {
  const t = useKitCopy();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-body font-semibold text-label">
        {label}
        {required && <span className="ms-0.5 text-danger" aria-hidden>*</span>}
        {optional && <span className="ms-1.5 font-normal text-tertiary">{t('Optional')}</span>}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-meta font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="hm-meta">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} dir="auto" className={cn('hm-field', className)} {...p} />;
});
export const TextArea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...p }, ref) {
  return <textarea ref={ref} dir="auto" className={cn('hm-field', className)} {...p} />;
});

const popup = 'hm-glass z-50 max-h-[min(22rem,var(--available-height))] min-w-[var(--anchor-width)] overflow-y-auto hm-scroll-thin rounded-2xl bg-[var(--pop)] p-1.5 text-label outline-none origin-[var(--transform-origin)] transition-[transform,filter] duration-200 data-[starting-style]:scale-90 data-[starting-style]:blur-[4px] data-[ending-style]:scale-90 data-[ending-style]:blur-[4px]';
const item = 'flex min-h-9 cursor-default select-none items-center gap-2 rounded-[10px] px-2.5 text-body outline-none data-[highlighted]:bg-fill-strong [&[data-disabled]:not([data-disabled=false])]:opacity-45 pointer-coarse:min-h-11';

export type Option = { value: string; label: string; hint?: string; disabled?: boolean };

export function Select({ id, value, onChange, options, placeholder, invalid, disabled, ariaLabel }: { id?: string; value: string | null; onChange: (v: string) => void; options: Option[]; placeholder?: string; invalid?: boolean; disabled?: boolean; ariaLabel?: string }) {
  const current = options.find((o) => o.value === value);
  return (
    <S.Root value={value ?? null} onValueChange={(v) => v != null && onChange(String(v))} disabled={disabled} items={options.map((o) => ({ value: o.value, label: o.label }))}>
      <S.Trigger id={id} aria-label={ariaLabel} aria-invalid={invalid || undefined} className="hm-field flex items-center justify-between gap-2 text-start">
        <S.Value className={cn(!current && 'text-tertiary')}>{current?.label ?? placeholder}</S.Value>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-tertiary" />
      </S.Trigger>
      <S.Portal>
        <S.Positioner sideOffset={6} alignItemWithTrigger={false} className="z-50">
          <S.Popup className={popup}>
            {options.map((o) => (
              <S.Item key={o.value} value={o.value} disabled={o.disabled} className={item}>
                <S.ItemText className="flex-1">{o.label}</S.ItemText>
                {o.hint && <span className="hm-meta">{o.hint}</span>}
                <S.ItemIndicator>
                  <Check aria-hidden className="size-4 text-tint-text" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Popup>
        </S.Positioner>
      </S.Portal>
    </S.Root>
  );
}

/** Pick a person (requester, owner, handover receiver, deployed by). */
export function PersonPicker({ id, people, value, onChange, placeholder, invalid, describe }: { id?: string; people: KitUser[]; value: string | null; onChange: (id: string | null) => void; placeholder?: string; invalid?: boolean; describe?: (u: KitUser) => string | undefined }) {
  const t = useKitCopy();
  const selected = people.find((p) => p.id === value) ?? null;
  return (
    <C.Root items={people} value={selected} onValueChange={(v: KitUser | null) => onChange(v?.id ?? null)} itemToStringLabel={(u: KitUser) => u.name} isItemEqualToValue={(a: KitUser, b: KitUser) => a.id === b.id}>
      <div className="relative">
        <C.Input id={id} placeholder={placeholder} aria-invalid={invalid || undefined} dir="auto" className="hm-field pe-9" />
        <C.Trigger aria-label={t('Choose')} className="absolute inset-y-0 end-1 grid w-8 place-items-center text-tertiary">
          <ChevronsUpDown aria-hidden className="size-4" />
        </C.Trigger>
      </div>
      <C.Portal>
        <C.Positioner sideOffset={6} className="z-50">
          <C.Popup className={popup}>
            <C.Empty className="px-2.5 py-2 text-tertiary">{t('Nothing matches.')}</C.Empty>
            <C.List>
              {(u: KitUser) => (
                <C.Item key={u.id} value={u} className={item}>
                  <Avatar user={u} size="sm" />
                  <span className="flex-1">{u.name}</span>
                  {describe?.(u) && <span className="hm-meta">{describe(u)}</span>}
                </C.Item>
              )}
            </C.List>
          </C.Popup>
        </C.Positioner>
      </C.Portal>
    </C.Root>
  );
}
