import RoleBadge from '@/components/common/RoleBadge';
import SettingsListItem from '@/components/settings/SettingsListItem';
import { Button } from '@/components/ui/button';
import type { TGroup } from '@/types/group.type';
import type { TMembership } from '@/types/permission.type';
import type { TProfileWithRole } from '@/types/profile.type';
import { ROLE_COLORS } from '@/types/role.type';
import { cn } from 'cn';
import { isEmpty } from 'lodash';
import { Link2, UserCog, X } from 'lucide-react';

interface SettingsAccountRowProps {
  profile: TProfileWithRole;
  /** Là tài khoản đang đăng nhập: hiện nhãn "Bạn". */
  isSelf: boolean;
  /** Lý do không đổi được vai trò, null nếu đổi được. */
  lockReason: string | null;
  disabled: boolean;
  onEdit: () => void;
  /** Được liên kết/gỡ liên kết thành viên (cần `group:admin` và `role:manage`); không được thì chỉ xem. */
  canLinkMembers: boolean;
  /** Nhóm, để hiện tên nhóm của từng liên kết. */
  groups: TGroup[];
  /** Các liên kết hiện có của tài khoản này. */
  memberships: TMembership[];
  onLink: () => void;
  onUnlink: (memberId: string) => void;
}

/**
 * Một tài khoản trong danh sách: email, huy hiệu vai trò đăng nhập, các thành viên đã liên kết
 * và menu "⋯" (đổi vai trò, liên kết thành viên). Gỡ liên kết chỉ hiện khi có `group:admin` và `role:manage`.
 */
export default function SettingsAccountRow({
  profile,
  isSelf,
  lockReason,
  disabled,
  onEdit,
  canLinkMembers,
  groups,
  memberships,
  onLink,
  onUnlink,
}: SettingsAccountRowProps) {
  const role = profile.roles;
  const actions = [
    ...(lockReason ? [] : [{ key: 'role', label: 'Đổi vai trò', icon: UserCog, onSelect: onEdit }]),
    ...(canLinkMembers ? [{ key: 'link', label: 'Liên kết thành viên', icon: Link2, onSelect: onLink }] : []),
  ];

  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn tài khoản ${profile.email}`}
      disabled={disabled}
      accentClassName={role ? (ROLE_COLORS[role.color] ?? ROLE_COLORS.slate).dotClass : undefined}
      actions={actions}
      footer={
        <>
          <div className="flex min-w-0 flex-col gap-1 px-3 pb-2">
            <span className="text-[11px] font-semibold text-gray-600">Liên kết thành viên</span>
            {isEmpty(memberships) ? (
              <span className="text-xs text-gray-500 italic">Chưa liên kết với thành viên nào.</span>
            ) : (
              <ul className="flex min-w-0 flex-wrap gap-1.5">
                {memberships.map((m: TMembership) => (
                  <li
                    key={m.member.id}
                    className={cn(
                      'flex max-w-full min-w-0 items-center gap-1 rounded-full bg-gray-100 py-0.5 pl-2.5 text-xs text-gray-800',
                      !canLinkMembers && 'pr-2.5',
                    )}
                  >
                    <span className="wrap-anywhere">
                      {groups.find((g: TGroup) => g.id === m.group_id)?.name ?? 'Nhóm'} · {m.member.name}
                    </span>
                    {canLinkMembers && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={disabled}
                        aria-label={`Gỡ liên kết ${m.member.name}`}
                        className="size-9 shrink-0 rounded-full text-muted-foreground sm:size-7"
                        onClick={() => onUnlink(m.member.id)}
                      >
                        <X className="size-4" aria-hidden />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {lockReason && <p className="px-3 pb-2 text-[11px] text-gray-600">{lockReason}</p>}
        </>
      }
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold wrap-anywhere">{profile.email}</span>
        {isSelf && (
          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Bạn</span>
        )}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-1.5 pt-0.5">
        {role ? (
          <RoleBadge name={role.name} color={role.color} icon={role.icon} className="max-w-full" />
        ) : (
          <span className="text-xs text-gray-500 italic">Chưa có vai trò (chỉ được xem)</span>
        )}
      </span>
    </SettingsListItem>
  );
}
