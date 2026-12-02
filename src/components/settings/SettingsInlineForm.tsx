'use client';

import { Button } from '@/components/ui/button';
import type { KeyboardEvent, ReactNode, SubmitEventHandler } from 'react';

interface SettingsInlineFormProps {
  title: string;
  /** Hàm xử lý submit của form (VD: kết quả `handleSubmit(...)` của react-hook-form). */
  onSubmit: SubmitEventHandler<HTMLFormElement>;
  onCancel: VoidFunction;
  submitLabel: string;
  /** Khóa nút lưu (form chưa hợp lệ, mất kết nối...). */
  submitDisabled?: boolean;
  /** Đang lưu: khóa nút lưu và bỏ qua Ctrl/Cmd+Enter. */
  submitting?: boolean;
  /** Gợi ý vì sao chưa lưu được, chỉ hiện khi `submitDisabled` (đọc qua aria-live). */
  helperText?: string;
  /** Các ô nhập của form. */
  children: ReactNode;
}

/**
 * Khung form thêm/sửa inline của các trang Cài đặt: viền xanh, tiêu đề, vùng ô nhập,
 * dòng gợi ý và nút Hủy / Lưu. Escape để hủy, Ctrl/Cmd+Enter để lưu từ bất kỳ ô nào.
 */
export default function SettingsInlineForm({
  title,
  onSubmit,
  onCancel,
  submitLabel,
  submitDisabled,
  submitting,
  helperText,
  children,
}: SettingsInlineFormProps) {
  function handleKeyDown(e: KeyboardEvent<HTMLFormElement>): void {
    if (e.key === 'Escape') {
      onCancel();
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (!submitDisabled && !submitting) e.currentTarget.requestSubmit();
    }
  }
  return (
    <form
      onSubmit={onSubmit}
      onKeyDown={handleKeyDown}
      noValidate
      className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3"
    >
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
      <div className="flex items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-gray-600">
          {submitDisabled ? helperText : ''}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button type="button" variant="ghost" className="min-h-11 sm:h-10 sm:min-h-0" onClick={onCancel}>
            Hủy
          </Button>
          <Button type="submit" className="min-h-11 sm:h-10 sm:min-h-0" disabled={submitDisabled || submitting}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
