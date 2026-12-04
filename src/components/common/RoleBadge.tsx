import { Badge } from '@/components/ui/badge';
import type { Gender, GuestSource } from '@/types/player.type';
import { ROLE_COLORS, type RoleColor, type RoleIcon } from '@/types/role.type';
import { cn } from 'cn';
import { isUndefined } from 'lodash';
import {
  Award,
  Crown,
  Feather,
  Handshake,
  Megaphone,
  Shield,
  Star,
  UserPen,
  Users,
  UserShield,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export const ROLE_ICON_MAP: Record<RoleIcon, LucideIcon> = {
  crown: Crown,
  shield: Shield,
  wallet: Wallet,
  star: Star,
  award: Award,
  feather: Feather,
  wrench: Wrench,
  users: Users,
  secretary: UserPen,
  'user-shield': UserShield,
};

export interface RoleBadgeProps {
  name?: string | null;
  color?: RoleColor | string | null;
  icon?: RoleIcon | string | null;
  role?: string | null;
  className?: string;
}

export default function RoleBadge({ name, color, icon, role, className }: RoleBadgeProps) {
  const displayText =
    name?.trim() || (role === 'LEADER' ? 'Trưởng nhóm' : role === 'VICE_LEADER' ? 'Phó nhóm' : role?.trim()) || '';

  if (!displayText) return null;

  let resolvedColor: RoleColor = 'slate';
  if (color && Object.hasOwn(ROLE_COLORS, color)) {
    resolvedColor = color as RoleColor;
  } else if (displayText === 'Trưởng nhóm') {
    resolvedColor = 'amber';
  } else if (displayText === 'Phó nhóm') {
    resolvedColor = 'violet';
  }

  const colorMeta = ROLE_COLORS[resolvedColor] || ROLE_COLORS.slate;
  let Icon: LucideIcon | null = null;
  if (icon && Object.hasOwn(ROLE_ICON_MAP, icon)) {
    Icon = ROLE_ICON_MAP[icon as RoleIcon];
  } else if (isUndefined(icon)) {
    if (displayText === 'Trưởng nhóm') Icon = Crown;
    else if (displayText === 'Phó nhóm') Icon = Shield;
  }

  return (
    <Badge title={displayText} className={cn('border-transparent', colorMeta.badgeClass, className)}>
      {Icon ? <Icon /> : <span className={cn('size-1.5 rounded-full shrink-0', colorMeta.dotClass)} />}
      {displayText}
    </Badge>
  );
}

export function GenderTag({ gender, className }: { gender: Gender; className?: string }) {
  return (
    <Badge
      className={cn(
        'shrink-0 border-transparent',
        gender === 'FEMALE' ? 'bg-pink-100 text-pink-700' : 'bg-sky-100 text-sky-700',
        className,
      )}
    >
      {gender === 'FEMALE' ? 'Nữ' : 'Nam'}
    </Badge>
  );
}

/** Huy hiệu người chơi vãng lai, cùng kiểu với `RoleBadge`: "Vãng lai" (bạn bè) hoặc "Vãng lai FB" (tuyển qua Facebook). */
export function GuestBadge({ source, className }: { source: GuestSource | null; className?: string }) {
  const fromFacebook: boolean = source === 'FACEBOOK';
  const Icon: LucideIcon = fromFacebook ? Megaphone : Handshake;

  return (
    <Badge
      title={fromFacebook ? 'Vãng lai, tuyển qua Facebook' : 'Vãng lai, bạn bè giới thiệu'}
      className={cn(
        'shrink-0 border-transparent',
        fromFacebook ? 'bg-blue-100 text-[#1877f2]' : 'bg-orange-100 text-orange-800',
        className,
      )}
    >
      <Icon aria-hidden />
      {fromFacebook ? 'Vãng lai FB' : 'Vãng lai'}
    </Badge>
  );
}
