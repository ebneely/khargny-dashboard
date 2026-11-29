'use client';
// ONE chip. Status, priority, app and role chips are the same component with a tone; colour never stands
// alone, every chip carries a word.
// Ported from E:\GE\ge_ticker\web\src\components\ui\chip.tsx (next-intl → the dashboard copy map; the
// reference's app-chip gold gradient becomes the 5argny brand gradient — no gold).
import * as React from 'react';
import { useKitCopy, useKitLang } from './kit-text';
import type { KitListItem } from './kit-types';
import { PRI_DOT } from './kit-color';
import { cn } from '@/lib/utils';
import { AppIcon } from './icon';

export type Tone = 'lapis' | 'faience' | 'amber' | 'amethyst' | 'malachite' | 'carnelian' | 'basalt' | 'neutral' | 'ink' | 'gold';
const tones: Record<Tone, string> = {
  lapis: 'bg-lapis-b text-lapis',
  faience: 'bg-faience-b text-faience',
  amber: 'bg-amber-b text-amber',
  amethyst: 'bg-amethyst-b text-amethyst',
  malachite: 'bg-malachite-b text-malachite',
  carnelian: 'bg-carnelian-b text-carnelian',
  basalt: 'bg-basalt-b text-basalt',
  neutral: 'bg-fill text-label',
  ink: 'bg-label text-content',
  gold: 'bg-tint text-on-tint',
};

export function Chip({ tone = 'neutral', icon, children, className, title }: { tone?: Tone; icon?: React.ReactNode; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cn('inline-flex min-h-5 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-meta font-semibold leading-none [&_svg]:size-3.5', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

/** Ticket statuses, in the words the kit's copy map carries (same tones as the reference). */
const TICKET: Record<string, [string, Tone]> = {
  new: ['New', 'lapis'],
  assigned: ['Assigned', 'faience'],
  in_progress: ['In progress', 'amber'],
  waiting: ['Waiting', 'amethyst'],
  resolved: ['Resolved', 'malachite'],
  closed: ['Closed', 'basalt'],
};
const ESC: Record<string, [string, Tone]> = {
  open: ['Open', 'lapis'],
  in_progress: ['In progress', 'amber'],
  needs_info: ['Needs information', 'amethyst'],
  done: ['Done', 'malachite'],
  fixed: ['Fixed', 'malachite'],
  wont_fix: ["Won't fix", 'basalt'],
  wont_do: ["Won't do", 'basalt'],
  cannot_reproduce: ['Cannot reproduce', 'basalt'],
  duplicate: ['Duplicate', 'basalt'],
  closed: ['Closed', 'basalt'],
};

export function StatusChip({ status, kind = 'ticket', fixed }: { status: string; kind?: 'ticket' | 'esc'; fixed?: boolean }) {
  const t = useKitCopy();
  const s = kind === 'esc' && fixed && status !== 'closed' && !['wont_fix', 'cannot_reproduce', 'duplicate'].includes(status) ? 'fixed' : status;
  const entry = (kind === 'ticket' ? TICKET : ESC)[s];
  return <Chip tone={entry?.[1] ?? 'neutral'}>{t(entry?.[0] ?? s)}</Chip>;
}

export function PriorityChip({ priority, plain }: { priority?: KitListItem; plain?: boolean }) {
  const locale = useKitLang();
  if (!priority) return null;
  const name = locale === 'ar' ? priority.nameAr : priority.name;
  if (plain)
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <span className={cn('size-[7px] rounded-full', PRI_DOT[priority.id])} aria-hidden />
        {name}
      </span>
    );
  return (
    <Chip icon={<span className={cn('size-[7px] rounded-full', PRI_DOT[priority.id])} aria-hidden />}>
      {name}
    </Chip>
  );
}

/** App chips always carry the app icon (Hallmark rule). */
export function AppChip({ system }: { system?: KitListItem }) {
  const locale = useKitLang();
  if (!system) return null;
  return (
    <span className="inline-flex min-h-[1.375rem] items-center gap-1.5 whitespace-nowrap rounded-full bg-label py-0.5 pe-2.5 ps-0.5 text-meta font-semibold text-content">
      <span className="grid size-[1.125rem] place-items-center rounded-full bg-[linear-gradient(#EE6F1B,#B4410F)] text-white [&_svg]:size-3">
        <AppIcon name={system.icon} />
      </span>
      {locale === 'ar' ? system.nameAr : system.name}
    </span>
  );
}

const ROLE_TONE: Record<string, Tone> = { super_admin: 'ink', software_team_lead: 'amber', tech_team_lead: 'amber' };
const ROLE_WORD: Record<string, string> = { super_admin: 'Super admin', software_team_lead: 'Software team lead', tech_team_lead: 'Tech team lead', employee: 'Employee' };

export function RoleChip({ role }: { role: string }) {
  const t = useKitCopy();
  return <Chip tone={ROLE_TONE[role] ?? 'neutral'}>{t(ROLE_WORD[role] ?? role)}</Chip>;
}
