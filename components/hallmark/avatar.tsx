// ONE avatar: the person's photo when there is one, otherwise a person icon on the tinted circle —
// never initials (owner, 2026-11-19). And its stack for "who is viewing".
// Ported from E:\GE\ge_ticker\web\src\components\ui\avatar.tsx (imports adapted; behaviour unchanged).
import { UserRound } from 'lucide-react';
import type { KitUser } from './kit-types';
import { avatarColor } from './kit-color';
import { cn } from '@/lib/utils';

type AvatarUser = Pick<KitUser, 'id' | 'name'> & { photoUrl?: string | null };

export function Avatar({ user, size = 'md', className }: { user: AvatarUser; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const s = size === 'sm' ? 'size-6' : size === 'lg' ? 'size-9' : size === 'xl' ? 'size-14' : 'size-7';
  const icon = size === 'sm' ? 'size-3.5' : size === 'lg' ? 'size-5' : size === 'xl' ? 'size-8' : 'size-4';
  if (user.photoUrl)
    // eslint-disable-next-line @next/next/no-img-element -- a private, short-lived photo URL, not a static asset
    return <img src={user.photoUrl} alt="" aria-hidden className={cn('shrink-0 rounded-full object-cover', s, className)} />;
  return (
    <span aria-hidden className={cn('inline-grid shrink-0 place-items-center rounded-full text-white', s, className)} style={{ background: avatarColor(user.id) }}>
      <UserRound className={icon} strokeWidth={2} />
    </span>
  );
}

export function AvatarStack({ users, max = 3 }: { users: AvatarUser[]; max?: number }) {
  return (
    <span className="inline-flex items-center">
      {users.slice(0, max).map((u, i) => (
        <Avatar key={u.id} user={u} size="sm" className={cn('ring-2 ring-content', i > 0 && '-ms-1.5')} />
      ))}
    </span>
  );
}
