'use client';

import RoleBadge from '@/components/common/RoleBadge';
import SettingsListItem, { type SettingsListItemAction } from '@/components/settings/SettingsListItem';
import { Badge } from '@/components/ui/badge';
import { PERMISSION_CATALOG, type PermissionKey } from '@/types/permission.type';
import { ROLE_COLORS, type TRole } from '@/types/role.type';
import { cn } from 'cn';
import { isEmpty } from 'lodash';
import { ChevronDown, Lock, Pencil, Trash2, Users } from 'lucide-react';
import { useId, useState } from 'react';

interface SettingsRoleRowProps {
  role: TRole;
  /** Số tài khoản đăng nhập đang giữ vai trò này (`profiles.role_id`). */
  accountCount: number;
  disabled: boolean;
  canEdit: boolean;
  canDelete: boolean;
  lockReason: string | null;
  onEdit: () => void;
  onDelete: () => void;
}

function permissionLabel(key: PermissionKey): string {
  return PERMISSION_CATALOG.find((item) => item.key === key)?.label ?? key;
}

/**
 * Một vai trò hệ thống trong danh sách: vạch màu bên trái, badge + số tài khoản, mô tả, nút thu gọn/mở danh sách
 * quyền hạn và menu "⋯" để sửa hoặc xóa (ẩn các thao tác bị khóa bởi phân quyền).
 */
export default function SettingsRoleRow({
  role,
  accountCount,
  disabled,
  canEdit,
  canDelete,
  lockReason,
  onEdit,
  onDelete,
}: SettingsRoleRowProps) {
  const permissionsId: string = useId();
  const [expanded, setExpanded] = useState<boolean>(false);
  const accentClassName: string = (ROLE_COLORS[role.color] ?? ROLE_COLORS.slate).dotClass;
  const permissionKeys: PermissionKey[] = role.role_permissions.map((item) => item.permission_key);
  const actions: SettingsListItemAction[] = [
    ...(canEdit ? [{ key: 'edit', label: 'Sửa vai trò', icon: Pencil, onSelect: onEdit }] : []),
    ...(canDelete
      ? [{ key: 'delete', label: 'Xóa vai trò', icon: Trash2, onSelect: onDelete, destructive: true, separatorBefore: canEdit }]
      : []),
  ];

  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn vai trò ${role.name}`}
      disabled={disabled}
      accentClassName={accentClassName}
      actions={actions}
      footer={
        role.is_admin ? (
          <p className="px-3 pb-2 text-[11px] text-gray-600">
            Giữ mọi quyền toàn hệ thống. Không tính tiền hay đánh dấu thanh toán: muốn làm thì liên kết với thành viên có chức
            danh phù hợp. Không chỉnh sửa hay xóa được.
          </p>
        ) : (
          <>
            {isEmpty(permissionKeys) ? (
              <p className="px-3 pb-2 text-[11px] text-gray-500 italic">Chưa có quyền nào</p>
            ) : (
              <div className="flex min-w-0 flex-col gap-1.5 px-3 pb-2">
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={permissionsId}
                  onClick={() => setExpanded((prev) => !prev)}
                  className="-ml-1.5 inline-flex min-h-8 w-fit cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium text-gray-600 outline-none hover:bg-muted hover:text-gray-900 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {permissionKeys.length} quyền
                  <ChevronDown className={cn('size-3.5 transition-transform', expanded && 'rotate-180')} aria-hidden />
                </button>
                <div id={permissionsId} hidden={!expanded} className="flex flex-wrap gap-1.5">
                  {permissionKeys.map((permKey: PermissionKey) => (
                    <Badge
                      key={permKey}
                      variant="outline"
                      className="border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-700"
                    >
                      {permissionLabel(permKey)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {lockReason && <p className="px-3 pb-2 text-[11px] text-gray-600">{lockReason}</p>}
          </>
        )
      }
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <RoleBadge name={role.name} color={role.color} icon={role.icon} className="max-w-full" />
        {role.is_admin && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
            <Lock className="size-3" aria-hidden />
            Hệ thống
          </span>
        )}
        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-gray-600">
          <Users className="size-3.5" aria-hidden />
          {accountCount} tài khoản
        </span>
      </span>
      {role.description && <span className="text-xs text-gray-700 wrap-anywhere">{role.description}</span>}
    </SettingsListItem>
  );
}
