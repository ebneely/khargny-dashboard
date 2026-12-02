// ONE inset group with rows (inspector, settings, details) and ONE table style (lists).
// Ported from E:\GE\ge_ticker\web\src\components\ui\list.tsx (kit classes carry the hm- prefix here:
// .grp → .hm-grp, so they can never collide with legacy dashboard CSS — vimpeccable §1a step 2).
import * as React from 'react';
import { cn } from '@/lib/utils';

export function Group({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="mb-1.5 flex items-center justify-between px-3">
          {title && <h3 className="text-[0.75rem] font-semibold text-hm-secondary">{title}</h3>}
          {action}
        </div>
      )}
      <div className="hm-grp">{children}</div>
    </section>
  );
}

export function Row({ label, children, className }: { label?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-h-[2.375rem] items-center gap-3 px-3 py-1.5', className)}>
      {label !== undefined && <span className="w-24 shrink-0 text-meta text-tertiary">{label}</span>}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function PageHeader({ title, sub, actions, chips, className }: { title: React.ReactNode; sub?: React.ReactNode; actions?: React.ReactNode; chips?: React.ReactNode; className?: string }) {
  // One page header: 22 px title, state chips beside it, one grey line, the page's one primary pill at the end edge.
  return (
    <header className={cn('mb-5 flex flex-wrap items-start justify-between gap-x-3 gap-y-2', className)}>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 tabIndex={-1} data-page-heading className="text-[1.375rem] font-bold leading-8 outline-none">
            {title}
          </h1>
          {chips && <div className="flex flex-wrap items-center gap-2">{chips}</div>}
        </div>
        {sub && <p className="mt-0.5 text-body text-hm-secondary">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionTitle({ children, count, action }: { children: React.ReactNode; count?: number; action?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-7 flex items-baseline justify-between gap-3 px-1">
      <h2 className="text-title font-bold">
        {children}
        {count !== undefined && <span className="ms-1.5 text-meta font-semibold text-tertiary">{count}</span>}
      </h2>
      {action}
    </div>
  );
}

/** Table style: header row in tertiary, hairlines between rows, rows highlight on hover. */
export function Table({ head, children, className }: { head: React.ReactNode[]; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('hm-grp relative overflow-x-auto', className)}>
      <table className="w-full border-collapse text-start">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" data-sort="none" className="whitespace-nowrap border-b border-line px-3.5 py-2.5 text-start text-meta font-semibold text-tertiary">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr+tr>td]:border-t [&>tr+tr>td]:border-line">{children}</tbody>
      </table>
    </div>
  );
}
export function Td({ children, className, colSpan }: { children?: React.ReactNode; className?: string; colSpan?: number }) {
  return (
    <td colSpan={colSpan} className={cn('px-3.5 py-2.5 align-middle', className)}>
      {children}
    </td>
  );
}
