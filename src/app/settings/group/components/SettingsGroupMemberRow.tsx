import RoleBadge, { GenderTag } from '@/components/common/RoleBadge';
import SettingsListItem from '@/components/settings/SettingsListItem';
import type { TMember } from '@/types/player.type';
import type { TMemberTitle } from '@/types/member-title.type';
import { Pencil, Trash2 } from 'lucide-react';

interface SettingsGroupMemberRowProps {
  /** Số thứ tự hiển thị (bắt đầu từ 1). */
  index: number;
  member: TMember;
  /** Chức danh của thành viên, undefined nếu là thành viên thường. */
  title: TMemberTitle | undefined;
  /** Email tài khoản đăng nhập đã liên kết (chỉ đọc), undefined nếu chưa liên kết. */
  linkedEmail?: string;
  disabled: boolean;
  /** Có `group:manage` trên nhóm này; không có thì ẩn menu sửa / xóa. */
  canManage: boolean;
  /** Được xóa thành viên này (ẩn "Xóa khỏi nhóm" khi đã liên kết và người dùng không có quyền liên kết `group:admin` + `role:manage`). */
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

/** Một thành viên trong danh sách nhóm: số thứ tự, tên (tự xuống dòng), huy hiệu chức danh, giới tính và menu "⋯". */
export default function SettingsGroupMemberRow({
  index,
  member,
  title,
  linkedEmail,
  disabled,
  canManage,
  canDelete,
  onEdit,
  onDelete,
}: SettingsGroupMemberRowProps) {
  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn thành viên ${member.name}`}
      disabled={disabled}
      actions={
        canManage
          ? [
              { key: 'edit', label: 'Sửa thành viên', icon: Pencil, onSelect: onEdit },
              ...(canDelete
                ? [
                    {
                      key: 'delete',
                      label: 'Xóa khỏi nhóm',
                      icon: Trash2,
                      onSelect: onDelete,
                      destructive: true,
                      separatorBefore: true,
                    },
                  ]
                : []),
            ]
          : []
      }
    >
      {/* items-baseline: số thứ tự (chữ nhỏ) thẳng hàng với dòng đầu của tên, kể cả khi tên xuống dòng */}
      <span className="flex min-w-0 items-baseline gap-2 py-0.5">
        <span className="w-6 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{index}.</span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-medium wrap-anywhere">{member.name}</span>
          <RoleBadge name={title?.name} color={title?.color} icon={title?.icon} />
          <GenderTag gender={member.gender} />
          {linkedEmail && <span className="min-w-0 text-xs text-muted-foreground wrap-anywhere">{linkedEmail}</span>}
        </span>
      </span>
    </SettingsListItem>
  );
}
