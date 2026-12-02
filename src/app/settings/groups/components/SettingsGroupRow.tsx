'use client';

import SettingsListItem from '@/components/settings/SettingsListItem';
import type { TGroup } from '@/types/group.type';
import { formatVND } from '@/utils/format.util';
import { isNil } from 'lodash';
import { ChevronRight, MapPin, Trash2, Users, Venus } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface SettingsGroupRowProps {
  group: TGroup;
  /** Tên sân hay chơi của nhóm, undefined nếu chưa chọn. */
  courtName: string | undefined;
  sessionCount: number;
  disabled: boolean;
  /** Có `group:manage` trên nhóm này; không có thì ẩn thao tác xóa. */
  canManage: boolean;
  onDelete: () => void;
}

/**
 * Một nhóm trong danh sách: cả khối nội dung là link mở trang chi tiết nhóm (mũi tên ở cuối),
 * menu "⋯" để mở chi tiết hoặc xóa nhóm.
 */
export default function SettingsGroupRow({
  group,
  courtName,
  sessionCount,
  disabled,
  canManage,
  onDelete,
}: SettingsGroupRowProps) {
  const router = useRouter();
  const maleCount: number = group.members.filter((m) => m.gender === 'MALE').length;
  const femaleCount: number = group.members.length - maleCount;

  return (
    <SettingsListItem
      href={`/settings/groups/${group.id}`}
      actionsLabel={`Tùy chọn nhóm ${group.name}`}
      disabled={disabled}
      actions={[
        {
          key: 'open',
          label: 'Mở chi tiết',
          icon: ChevronRight,
          onSelect: () => router.push(`/settings/groups/${group.id}`),
        },
        ...(canManage
          ? [
              {
                key: 'delete',
                label: 'Xóa nhóm',
                icon: Trash2,
                onSelect: onDelete,
                destructive: true,
                separatorBefore: true,
              },
            ]
          : []),
      ]}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-semibold wrap-anywhere">{group.name}</span>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
              {group.members.length} người · {maleCount} nam · {femaleCount} nữ
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#be185d]">
              <Venus className="size-3.5 shrink-0" aria-hidden />
              Trần nữ {formatVND(group.female_cap)}
            </span>
            <span className="inline-flex min-w-0 items-start gap-1">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-gray-500" aria-hidden />
              {isNil(courtName) ? (
                <span className="text-gray-500 italic">Chưa chọn sân hay chơi</span>
              ) : (
                <span className="min-w-0 wrap-anywhere">{courtName}</span>
              )}
            </span>
            <span className="text-gray-500">{sessionCount} buổi đã lưu</span>
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </span>
    </SettingsListItem>
  );
}
