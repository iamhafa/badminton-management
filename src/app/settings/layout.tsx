import type { ReactNode } from 'react';

/**
 * Khung chung của các trang Cài đặt: căn giữa nội dung.
 * Tab điều hướng đã được chuyển vào AppSidebar chính.
 */
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">{children}</div>;
}
