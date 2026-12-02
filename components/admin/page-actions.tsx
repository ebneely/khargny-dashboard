'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button, ButtonLink } from '@/components/hallmark/button';
import { useDashboardReadOnly } from '@/components/auth/read-only-gate';
import { DashboardText } from './dashboard-text';
import { FormActionBar } from './form-action-bar';

export interface PageAction {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: ReactNode;
  allowed?: boolean;
  readOnly?: boolean;
  viewerAllowed?: boolean;
  disabledReason?: string;
  disabled?: boolean;
  traceId?: string;
}

export function PageActions({ actions, form = false, scope = 'page' }: { actions: PageAction[]; form?: boolean; /** Kept for old callers: every page now mirrors only on phones. */ mobileMirrorWhenHidden?: boolean; scope?: 'page' | 'record' }) {
  const viewer = useDashboardReadOnly();
  const header = useRef<HTMLDivElement>(null);
  const [mirror, setMirror] = useState(false);
  useEffect(() => {
    // One action place (DIRECTION P4): the bar mirrors the header action only on phones, once it scrolled away.
    if (scope === 'record' || !header.current) return;
    const phone = window.matchMedia('(max-width: 639px)');
    let headerVisible = true;
    const update = () => setMirror(phone.matches && !headerVisible);
    const observer = new IntersectionObserver(([entry]) => { headerVisible = entry.isIntersecting; update(); });
    observer.observe(header.current); phone.addEventListener('change', update);
    return () => { observer.disconnect(); phone.removeEventListener('change', update); };
  }, [scope]);
  const visible = actions.filter((action) => action.allowed !== false && (!viewer || action.readOnly || action.viewerAllowed));
  if (!visible.length) return null;
  // Kit pills at 32 px: the first action is the one primary, the rest are soft; "Add …" gets the plus icon.
  const buttons = () => visible.slice(0, 2).map((action, index) => {
    // Cancel and Back are never the orange primary (row 33 P4).
    const props = { variant: index === 0 && !/^(Cancel|Back)/.test(action.label) ? 'primary' as const : 'soft' as const, icon: action.icon ?? (action.label.startsWith('Add ') ? <Plus aria-hidden="true" /> : undefined), 'data-ro-allow': action.readOnly || action.viewerAllowed ? 'true' : undefined, 'data-trace-id': action.traceId };
    const text = <DashboardText>{action.label}</DashboardText>;
    return action.href ? <ButtonLink key={action.label} href={action.href} {...props}>{text}</ButtonLink>
      : <Button key={action.label} onClick={action.onClick} disabled={action.disabled} title={action.disabled ? action.disabledReason : undefined} {...props}>{text}</Button>;
  });
  return <div ref={header} data-slot="page-actions" data-action-scope={scope} data-mirror={scope === 'record' ? "none" : "mobile-when-hidden"} className="print-hide flex flex-wrap items-center gap-2">
    {buttons()}
    {scope !== 'record' && !form && mirror && <FormActionBar dirty={false} saving={false}>{buttons()}</FormActionBar>}
  </div>;
}
