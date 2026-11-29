'use client';
// ONE floating finalizing bar (vimpeccable §1a/§1c): the page's Save / Complete / Create / Delete pills
// live in a glass capsule that hugs its content (total + pills side by side, no empty stretch), rendered
// at the page root so it centres on the page area. Sticky at the bottom; it grows and shrinks from the
// middle on a critically damped layout spring when its pills change; a deep layered shadow (hairline ring
// + soft near shadow + long far shadow) keeps it above the content; safe-area spacing on phones;
// solid under prefers-reduced-transparency (the .hm-glass rule in hallmark.css).
import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

export function ActionBar({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className={cn('pointer-events-none sticky bottom-0 z-40 pt-6 pb-[max(env(safe-area-inset-bottom),0.75rem)] print:hidden', className)}>
      <motion.div
        layout={!reduce}
        transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
        className={cn(
          'hm-glass pointer-events-auto mx-auto flex w-fit max-w-full items-center justify-center gap-2 rounded-[1.625rem] px-2.5 py-2',
          'shadow-[0_0_0_1px_var(--line),0_8px_24px_rgba(36,28,22,.14),0_24px_64px_rgba(36,28,22,.24)]',
        )}
      >
        {children}
      </motion.div>
    </div>
  );
}
