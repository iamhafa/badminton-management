import { Button } from '@/components/ui/button';
import { isNil } from 'lodash';
import { Plus } from 'lucide-react';

interface SettingsPageHeaderProps {
  title: string;
  /** Số mục trong danh sách, hiện trong viên xám cạnh tiêu đề. Bỏ trống để ẩn. */
  count?: number;
  /** Nhãn đọc cho trình đọc màn hình của viên số lượng (VD: "2 sân"). */
  countLabel?: string;
  /** Mô tả một dòng dưới tiêu đề. */
  description: string;
  /** Nhãn nút thêm (VD: "Thêm sân"). Bỏ trống (cùng `onAdd`) thì không có nút thêm. */
  addLabel?: string;
  onAdd?: VoidFunction;
  /** Ẩn nút thêm (VD: khi form thêm mới đang mở). */
  addHidden?: boolean;
  addDisabled?: boolean;
}

/** Tiêu đề gọn của các trang danh sách trong Cài đặt: tên + số lượng, nút "+ Thêm..." và mô tả một dòng. */
export default function SettingsPageHeader({
  title,
  count,
  countLabel,
  description,
  addLabel,
  onAdd,
  addHidden,
  addDisabled,
}: SettingsPageHeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          {!isNil(count) && (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700" aria-label={countLabel}>
              {count}
            </span>
          )}
        </div>
        {!addHidden && addLabel && onAdd && (
          <Button size="sm" className="h-9 sm:h-8" onClick={onAdd} disabled={addDisabled}>
            <Plus /> {addLabel}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
