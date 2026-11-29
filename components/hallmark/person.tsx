'use client';
// ONE person control: avatar (+ name) that opens the person's profile card. Wide/regular: a popover anchored
// to the avatar, growing from it with a critically damped spring (no fade). Compact: the shared bottom Sheet.
// Enter/Space open, Esc closes, focus returns to the trigger (Base UI).
// Ported from E:\GE\ge_ticker\web\src\components\ui\person.tsx. The reference fetched the profile by id from
// its own API (usePerson/useLists, staff-only); this dashboard has no such endpoints, so the profile fields
// arrive as props on the user object and the card renders only what it was given.
import * as React from 'react';
import { Copy, Mail, MessageSquare, Phone } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverPortal, PopoverPositioner, PopoverPopup } from './animate-ui/primitives/base/popover';
import type { KitUser } from './kit-types';
import { useKitCopy } from './kit-text';
import { cn } from '@/lib/utils';
import { Avatar } from './avatar';
import { RoleChip } from './chip';
import { Sheet } from './sheet';
import { toast } from './toast';
import { useCompact } from './animate-ui/hooks/use-compact';

type Props = {
  user: Pick<KitUser, 'id' | 'name'> & Partial<Omit<KitUser, 'id' | 'name'>>;
  /** Show the name next to the avatar (default true). */
  withName?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  nameClassName?: string;
  /** Contextual action, e.g. "Message in this ticket". */
  onMessage?: () => void;
  children?: React.ReactNode;
};

function ProfileBody({ user, onMessage, close }: { user: Props['user']; onMessage?: () => void; close: () => void }) {
  const t = useKitCopy();
  if (!user.email && !user.phone && !user.title && !(user.roles ?? []).some((r) => r !== 'employee'))
    return (
      <div className="flex items-center gap-3">
        <Avatar user={user} size="xl" />
        <p className="text-title font-bold leading-tight">{user.name}</p>
      </div>
    );
  const copy = async () => {
    if (!user.email) return;
    try {
      await navigator.clipboard.writeText(user.email);
      toast(t('Copied.'));
    } catch {
      toast(t('Copy failed.'), { tone: 'error' });
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar user={user} size="xl" />
        <div className="min-w-0">
          <p className="text-title font-bold leading-tight">{user.name}</p>
          {user.title && <p className="text-hm-secondary">{user.title}</p>}
        </div>
      </div>
      {user.roles && user.roles.some((r) => r !== 'employee') && (
        <div className="flex flex-wrap gap-1">
          {user.roles.filter((r) => r !== 'employee').map((r) => (
            <RoleChip key={r} role={r} />
          ))}
        </div>
      )}
      <div className="hm-grp">
        {user.email && (
          <div className="flex min-h-10 items-center gap-2.5 px-3 py-1.5">
            <Mail className="size-4 shrink-0 text-tertiary" aria-hidden />
            <a href={`mailto:${user.email}`} className="hm-link min-w-0 flex-1 truncate">
              <bdi>{user.email}</bdi>
            </a>
            <button type="button" onClick={copy} aria-label={t('Copy the email')} className="grid size-8 place-items-center rounded-full text-hm-secondary hover:bg-fill pointer-coarse:size-11">
              <Copy className="size-4" aria-hidden />
            </button>
          </div>
        )}
        {user.phone && (
          <div className="flex min-h-10 items-center gap-2.5 px-3 py-1.5">
            <Phone className="size-4 shrink-0 text-tertiary" aria-hidden />
            <bdi>{user.phone}</bdi>
          </div>
        )}
      </div>
      {onMessage && (
        <button
          type="button"
          onClick={() => {
            close();
            onMessage();
          }}
          className="flex min-h-10 items-center justify-center gap-2 rounded-full bg-fill font-semibold transition-transform duration-100 active:scale-[.97] pointer-coarse:min-h-11"
        >
          <MessageSquare className="size-4" aria-hidden />
          {t('Message here')}
        </button>
      )}
    </div>
  );
}

export function Person({ user, withName = true, size = 'md', className, nameClassName, onMessage, children }: Props) {
  const t = useKitCopy();
  const compact = useCompact();
  const [open, setOpen] = React.useState(false);
  const label = t('Profile of') + ' ' + user.name;
  const face = (
    <>
      <Avatar user={user} size={size} />
      {withName && <span className={cn('font-semibold', nameClassName)}>{children ?? user.name}</span>}
    </>
  );
  // The shared pill (hallmark.css .hm-pill-hover), hugging the avatar: the avatar's circle sits concentric
  // inside the pill's end. align-middle: inside a running sentence the chip centres on the text line
  // instead of sitting on its baseline.
  const triggerClass = cn('hm-pill-hover inline-flex items-center gap-1.5 text-start align-middle', withName ? 'py-0.5 ps-0.5 pe-2 -my-0.5 -ms-0.5 -me-2' : 'p-0.5 -m-0.5', className);

  if (compact)
    return (
      <>
        <button type="button" aria-label={label} aria-haspopup="dialog" className={triggerClass} onClick={() => setOpen(true)}>
          {face}
        </button>
        <Sheet open={open} onOpenChange={setOpen} title={user.name}>
          <ProfileBody user={user} onMessage={onMessage} close={() => setOpen(false)} />
        </Sheet>
      </>
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={label} className={triggerClass}>
        {face}
      </PopoverTrigger>
      <PopoverPortal>
        <PopoverPositioner sideOffset={8} align="start" className="z-50">
          <PopoverPopup className="hm-glass w-[20rem] origin-[var(--transform-origin)] rounded-[20px] bg-[var(--pop)] p-4 text-label outline-none">
            <ProfileBody user={user} onMessage={onMessage} close={() => setOpen(false)} />
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </Popover>
  );
}
