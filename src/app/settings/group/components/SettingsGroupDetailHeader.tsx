'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { TGroup } from '@/types/group.type';
import { formatVND } from '@/utils/format.util';
import { isNil } from 'lodash';
import { Ellipsis, MapPin, Pencil, Trash2, Users, Venus } from 'lucide-react';

interface SettingsGroupDetailHeaderProps {
  group: TGroup;
  /** Tên sân hay chơi của nhóm, undefined nếu chưa chọn. */
  courtName: string | undefined;
  sessionCount: number;
  /** Khóa menu "⋯" (mất kết nối, đang lưu...). */
  disabled: boolean;
  /** Có `group:manage` trên nhóm này; không có thì ẩn "Sửa thông tin nhóm". */
  canManage: boolean;
  /** Xóa được nhóm này (`group:admin`); không có thì ẩn "Xóa nhóm". */
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

/** Đầu trang chi tiết nhóm: tên nhóm (tự xuống dòng), menu "⋯" sửa / xóa nhóm và các thông tin tóm tắt. */
export default function SettingsGroupDetailHeader({
  group,
  courtName,
  sessionCount,
  disabled,
  canManage,
  canDelete,
  onEdit,
  onDelete,
}: SettingsGroupDetailHeaderProps) {
  const maleCount: number = group.members.filter((m) => m.gender === 'MALE').length;
  const femaleCount: number = group.members.length - maleCount;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-w-0 items-start justify-between gap-2">
        <h2 className="min-w-0 pt-1.5 text-lg font-semibold wrap-anywhere sm:pt-1">{group.name}</h2>
        {(canManage || canDelete) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={disabled}
              render={<Button variant="ghost" size="icon" className="size-11 shrink-0 text-muted-foreground sm:size-9" />}
              aria-label={`Tùy chọn nhóm ${group.name}`}
            >
              <Ellipsis className="size-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-max">
              {canManage && (
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil aria-hidden /> Sửa thông tin nhóm
                </DropdownMenuItem>
              )}
              {canDelete && (
                <>
                  {canManage && <DropdownMenuSeparator />}
                  <DropdownMenuItem variant="destructive" onClick={onDelete}>
                    <Trash2 aria-hidden /> Xóa nhóm
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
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
      </div>
    </div>
  );
}
