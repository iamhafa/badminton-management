'use client';

import RoleBadge from '@/components/common/RoleBadge';
import SettingsListItem from '@/components/settings/SettingsListItem';
import type { TMemberTitle } from '@/types/member-title.type';
import { PERMISSION_CATALOG, type PermissionKey } from '@/types/permission.type';
import { ROLE_COLORS } from '@/types/role.type';
import { isEmpty } from 'lodash';
import { Pencil, Trash2, Users } from 'lucide-react';

interface SettingsTitleRowProps {
  title: TMemberTitle;
  memberCount: number;
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function permissionLabel(key: PermissionKey): string {
  return PERMISSION_CATALOG.find((p) => p.key === key)?.label ?? key;
}

/** Một chức danh trong danh sách: vạch màu, huy hiệu, số thành viên, tóm tắt quyền và menu "⋯" sửa/xóa. */
export default function SettingsTitleRow({ title, memberCount, disabled, onEdit, onDelete }: SettingsTitleRowProps) {
  const accentClassName: string = (ROLE_COLORS[title.color] ?? ROLE_COLORS.slate).dotClass;
  const keys: PermissionKey[] = title.title_permissions.map((p) => p.permission_key);

  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn chức danh ${title.name}`}
      disabled={disabled}
      accentClassName={accentClassName}
      actions={[
        { key: 'edit', label: 'Sửa chức danh', icon: Pencil, onSelect: onEdit },
        { key: 'delete', label: 'Xóa chức danh', icon: Trash2, onSelect: onDelete, destructive: true, separatorBefore: true },
      ]}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <RoleBadge name={title.name} color={title.color} icon={title.icon} className="max-w-full" />
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-gray-600">
          <Users className="size-3.5" aria-hidden />
          {memberCount} thành viên
        </span>
      </span>
      {isEmpty(keys) ? (
        <span className="text-[11px] text-gray-500 italic">Chưa có quyền nào</span>
      ) : (
        <span className="text-xs text-gray-700 wrap-anywhere">{keys.map(permissionLabel).join(' · ')}</span>
      )}
    </SettingsListItem>
  );
}
