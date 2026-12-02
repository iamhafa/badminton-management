import LoadingState from '@/components/common/LoadingState';
import type { ReactNode } from 'react';

interface SettingsListCardProps {
  loading: boolean;
  /** Mất kết nối Cloud: hiện thông báo không thể chỉnh sửa. */
  offline: boolean;
  /** Lỗi tải danh sách, null nếu không có lỗi. */
  errorMessage?: string | null;
  /** Câu hiển thị khi danh sách trống (và không mở form thêm mới). */
  emptyText: string;
  isEmpty: boolean;
  /** Form thêm mới, hiện trên danh sách. Khi có form thì không hiện câu danh sách trống. */
  createForm?: ReactNode;
  /** Các dòng `<li>` của danh sách (thường là `SettingsListItem`). */
  children: ReactNode;
}

/**
 * Vùng trạng thái + danh sách của các trang Cài đặt: thông báo offline, lỗi tải, form thêm mới,
 * trạng thái chờ / trống, rồi danh sách trong một thẻ bo góc chia dòng. Trả về fragment để dùng
 * khoảng cách (`gap`) của khung trang. Thẻ `<ul>` chỉ hiện khi danh sách có dữ liệu.
 */
export default function SettingsListCard({
  loading,
  offline,
  errorMessage,
  emptyText,
  isEmpty,
  createForm,
  children,
}: SettingsListCardProps) {
  return (
    <>
      {offline && <p className="text-xs text-destructive">Chưa kết nối Cloud nên không thể chỉnh sửa.</p>}
      {errorMessage && <p className="text-xs text-destructive">{errorMessage}</p>}
      {createForm}
      {loading ? <LoadingState /> : isEmpty && !createForm ? <p className="text-muted-foreground">{emptyText}</p> : null}
      {!isEmpty && <ul className="divide-y overflow-hidden rounded-2xl border bg-card">{children}</ul>}
    </>
  );
}
