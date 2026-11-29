'use client';
// ONE mark: the stamp for a step or a gate. "Marks" is only the visual; the words stay the copy map's
// (Pending / Done / Not applicable / Skipped (hotfix) / Reverted).
// Striking is the one celebratory motion: it presses to .92 and springs back (damping .8, response .3) while the
// tint fills from the top. It runs when the state *arrives* from the server, never on the click.
// Ported from E:\GE\ge_ticker\web\src\components\ui\mark.tsx: next-intl → the dashboard copy map, the
// reference's schemas → kit-types, and the gold stamp becomes the 5argny brand gradient — no gold.
import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useKitCopy } from './kit-text';
import type { EscalationSummary, StepState } from './kit-types';
import { cn } from '@/lib/utils';
import { Globe, Wrench } from 'lucide-react';
import { stepIcon } from './icon';

export type MarkState = 'struck' | 'pending' | 'na' | 'skip' | 'reverted';
export const markStateOf = (s: StepState, skipKind?: string | null): MarkState =>
  s === 'done' ? 'struck' : s === 'reverted' ? 'reverted' : s === 'not_applicable' ? (skipKind === 'hotfix' ? 'skip' : 'na') : 'pending';

const SIZE = { xs: 'size-[1.125rem] rounded-[5px] [&_svg]:size-3', sm: 'h-7 w-6 rounded-[7px] [&_svg]:size-3.5', lg: 'h-[3.25rem] w-[3.25rem] rounded-xl [&_svg]:size-7' } as const;
/** The struck stamp: the 5argny sunset gradient (the reference used gold; no gold in this dashboard). */
const STRUCK_GRADIENT = 'linear-gradient(#EE6F1B,#B4410F)';
const LOOK: Record<MarkState, string> = {
  struck: `bg-[linear-gradient(#EE6F1B,#B4410F)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,.6),inset_0_-2px_0_rgba(122,44,10,.5),0_1px_2px_rgba(122,44,10,.28)]`,
  pending: 'bg-[var(--mark-off)] text-tertiary outline-dashed outline-1 -outline-offset-1 outline-[var(--mark-off-line)] shadow-[inset_0_1px_2px_rgba(36,28,22,.16)]',
  na: 'bg-basalt-b text-tertiary',
  skip: 'bg-amber-b text-amber outline-dashed outline-1 -outline-offset-1 outline-[#C77A12]',
  reverted: 'bg-carnelian-b text-carnelian shadow-[inset_0_0_0_1.5px_#B8391F]',
};
const STATE_WORD: Record<MarkState, string> = { struck: 'Done', pending: 'Pending', na: 'Not applicable', skip: 'Skipped (hotfix)', reverted: 'Reverted' };

export function Mark({ state, icon: Icon, size = 'sm', label }: { state: MarkState; icon: React.ComponentType<{ 'aria-hidden'?: boolean; strokeWidth?: number }>; size?: keyof typeof SIZE; label?: string }) {
  const reduce = useReducedMotion();
  const prev = React.useRef(state);
  const [strikeKey, setStrikeKey] = React.useState(0);
  React.useEffect(() => {
    if (state === 'struck' && prev.current !== 'struck') setStrikeKey((k) => k + 1);
    prev.current = state;
  }, [state]);
  const struck = state === 'struck';
  return (
    <span role={label ? 'img' : undefined} aria-label={label} className="inline-flex flex-col items-center gap-[2px]">
      <motion.span
        key={strikeKey}
        initial={strikeKey && !reduce ? { scale: 0.92 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', bounce: 0.2, duration: 0.3 }}
        className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden', SIZE[size], LOOK[state])}
      >
        {struck && strikeKey > 0 && !reduce && (
          <motion.span
            aria-hidden
            className="absolute inset-0"
            style={{ background: STRUCK_GRADIENT }}
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
          />
        )}
        <span className="relative">
          <Icon aria-hidden strokeWidth={1.75} />
        </span>
      </motion.span>
      {/* the stamp underline on struck marks */}
      {struck && size !== 'xs' && <span aria-hidden className={cn('h-[2px] rounded-full bg-[#B4410F]', size === 'lg' ? 'w-8' : 'w-3.5')} />}
    </span>
  );
}

/** The gate mark of one escalation. A final outcome strikes it too. */
export function gateMarkOf(e: Pick<EscalationSummary, 'kind' | 'status' | 'productionState' | 'fixed'>): MarkState {
  const final = ['wont_fix', 'wont_do', 'cannot_reproduce', 'duplicate'].includes(e.status);
  if (e.kind === 'it_task') return e.status === 'done' || e.status === 'closed' || final ? 'struck' : 'pending';
  if (final) return 'struck';
  if (e.productionState === 'done' || e.productionState === 'not_applicable') return 'struck';
  if (e.productionState === 'reverted') return 'reverted';
  return 'pending';
}

/** Lists: 18 px gate marks with a count such as 1/2. */
export function GateMarks({ escalations }: { escalations: EscalationSummary[] }) {
  const t = useKitCopy();
  if (!escalations.length) return <span className="text-tertiary">—</span>;
  const states = escalations.map(gateMarkOf);
  const struck = states.filter((s) => s === 'struck').length;
  return (
    <span className="inline-flex items-center gap-1" title={t('{struck} of {total} gates done').replace('{struck}', String(struck)).replace('{total}', String(states.length))}>
      {escalations.map((e, i) => (
        <Mark key={e.id} size="xs" state={states[i]} icon={e.kind === 'dev_bug' ? Globe : Wrench} label={`${e.number}: ${t(STATE_WORD[states[i]])}`} />
      ))}
      <span className="ms-0.5 text-meta font-semibold text-hm-secondary">
        {struck}/{states.length}
      </span>
    </span>
  );
}

/** Lists: a dev bug's steps as 18 px marks, shown as "Fixed" when every step is Done or Not applicable. */
export function StepMarks({ steps }: { steps: { environment: string; isProduction: boolean; state: StepState; skipKind: string | null }[] }) {
  const t = useKitCopy();
  return (
    <span className="inline-flex items-center gap-1">
      {steps.map((s) => (
        <Mark key={s.environment} size="xs" state={markStateOf(s.state, s.skipKind)} icon={stepIcon(s.environment, s.isProduction)} label={`${s.environment}: ${t(STATE_WORD[markStateOf(s.state, s.skipKind)])}`} />
      ))}
    </span>
  );
}
