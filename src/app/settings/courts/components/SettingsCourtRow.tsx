import SettingsListItem from '@/components/settings/SettingsListItem';
import type { TCourt } from '@/types/court.type';
import type { TGroup } from '@/types/group.type';
import { isEmpty } from 'lodash';
import { MapPin, Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';

interface SettingsCourtRowProps {
  court: TCourt;
  groups: TGroup[];
  disabled: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

/** Một sân trong danh sách: khối thông tin không tương tác, menu "⋯" để sửa hoặc xóa, chip các nhóm dùng sân làm mặc định. */
export default function SettingsCourtRow({ court, groups, disabled, onEdit, onDelete }: SettingsCourtRowProps) {
  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn sân ${court.name}`}
      disabled={disabled}
      actions={[
        { key: 'edit', label: 'Sửa sân', icon: Pencil, onSelect: onEdit },
        { key: 'delete', label: 'Xóa sân', icon: Trash2, onSelect: onDelete, destructive: true, separatorBefore: true },
      ]}
      footer={
        isEmpty(groups) ? (
          <p className="px-3 pb-2 text-[11px] text-gray-500 italic">Chưa có nhóm chơi mặc định</p>
        ) : (
          <div role="group" aria-label="Sân mặc định của các nhóm" className="flex min-w-0 items-start gap-1.5 px-3 pb-2">
            <span className="shrink-0 pt-0.5 text-[11px] font-medium text-gray-500">Sân mặc định của</span>
            <div className="flex min-w-0 flex-wrap gap-1">
              {groups.map((group: TGroup) => (
                <Link
                  key={group.id}
                  href={`/settings/groups/${group.id}`}
                  className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-800 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {group.name}
                </Link>
              ))}
            </div>
          </div>
        )
      }
    >
      <span className="font-semibold wrap-anywhere">{court.name}</span>
      {court.address && (
        <span className="flex min-w-0 items-start gap-1 text-xs text-gray-700">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-gray-500" aria-hidden />
          <span className="min-w-0 flex-1 wrap-anywhere whitespace-pre-line">{court.address}</span>
        </span>
      )}
    </SettingsListItem>
  );
}
