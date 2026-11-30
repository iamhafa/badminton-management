'use client';

import RoleBadge from '@/components/common/RoleBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PERMISSION_CATALOG, type PermissionKey, type TRole } from '@/types/role.type';
import { Pencil, Trash2, Users } from 'lucide-react';

interface SettingsRoleCardProps {
  role: TRole;
  memberCount: number;
  disabled?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

const PERMISSION_LABELS: Record<PermissionKey, string> = PERMISSION_CATALOG.reduce(
  (map, item) => {
    map[item.key] = item.label;
    return map;
  },
  {} as Record<PermissionKey, string>,
);

/** Một dòng hiển thị vai trò trong danh sách: badge màu, mô tả, các quyền hạn và nút Sửa / Xóa. */
export default function SettingsRoleCard({ role, memberCount, disabled, onEdit, onDelete }: SettingsRoleCardProps) {
  return (
    <CardHeader className="px-0">
      <CardTitle className="flex flex-wrap items-center gap-2 text-base">
        <RoleBadge name={role.name} color={role.color} icon={role.icon} />
        <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
          <Users className="size-3.5" />
          {memberCount} thành viên
        </span>
      </CardTitle>

      <CardDescription className="flex flex-col gap-2 text-xs">
        {role.description && <span className="wrap-break-word text-gray-700">{role.description}</span>}

        {role.permissions.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {role.permissions.map((permKey) => (
              <Badge key={permKey} variant="outline" className="border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-700">
                {PERMISSION_LABELS[permKey] ?? permKey}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="italic text-muted-foreground">Chưa gắn quyền hạn quản trị nào</span>
        )}
      </CardDescription>

      <CardAction className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Sửa vai trò"
          title="Sửa vai trò"
          onClick={onEdit}
          disabled={disabled}
          className="size-10 text-muted-foreground sm:size-7"
        >
          <Pencil className="size-4 sm:size-3.5" aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Xóa vai trò"
          title="Xóa vai trò"
          onClick={onDelete}
          disabled={disabled}
          className="size-10 text-muted-foreground hover:text-destructive sm:size-7"
        >
          <Trash2 className="size-4 sm:size-3.5" aria-hidden />
        </Button>
      </CardAction>
    </CardHeader>
  );
}
