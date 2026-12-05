import SettingsListItem, { type SettingsListItemAction } from '@/components/settings/SettingsListItem';
import type { TShuttlecock } from '@/types/shuttlecock.type';
import { formatVND, SHUTTLES_PER_TUBE } from '@/utils/format.util';
import { Feather, Pencil, Star, Trash2 } from 'lucide-react';
interface SettingsShuttlecockRowProps {
  shuttlecock: TShuttlecock;
  disabled: boolean;
  onSetDefault: () => void;
  onEdit: () => void;
  onDelete: () => void;
}
/** Một loại cầu trong danh sách: tên + nhãn mặc định, giá ống / quả, menu "⋯" để đặt mặc định, sửa hoặc xóa. */
export default function SettingsShuttlecockRow({
  shuttlecock,
  disabled,
  onSetDefault,
  onEdit,
  onDelete,
}: SettingsShuttlecockRowProps) {
  const perShuttle: number = Math.round(shuttlecock.tube_price / SHUTTLES_PER_TUBE);
  const actions: SettingsListItemAction[] = [
    ...(shuttlecock.is_default ? [] : [{ key: 'default', label: 'Đặt làm mặc định', icon: Star, onSelect: onSetDefault }]),
    { key: 'edit', label: 'Sửa loại cầu', icon: Pencil, onSelect: onEdit },
    { key: 'delete', label: 'Xóa loại cầu', icon: Trash2, onSelect: onDelete, destructive: true, separatorBefore: true },
  ];
  return (
    <SettingsListItem
      actionsLabel={`Tùy chọn loại cầu ${shuttlecock.name}`}
      disabled={disabled}
      actions={actions}
      footer={shuttlecock.is_default && <p className="px-3 pb-2 text-[11px] text-gray-500">Tự chọn sẵn khi vào màn Tính tiền.</p>}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 font-semibold wrap-anywhere">{shuttlecock.name}</span>
        {shuttlecock.is_default && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            <Star className="size-3 fill-amber-500 text-amber-500" aria-hidden /> Mặc định
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-1 text-xs text-gray-700">
        <Feather className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
        <span className="font-medium text-gray-800">{formatVND(shuttlecock.tube_price)}/ống</span>
        <span className="text-[11px] text-gray-500">({formatVND(perShuttle)}/quả)</span>
      </span>
    </SettingsListItem>
  );
}
