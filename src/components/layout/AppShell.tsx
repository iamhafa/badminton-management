'use client';

import AppSidebar from '@/components/layout/AppSidebar';
import HeaderLayout from '@/components/layout/HeaderLayout';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * Khung giao diện chính của app. Ẩn Sidebar và Header trên trang `/login`
 * để màn hình đăng nhập hiển thị tập trung toàn màn hình.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname: string = usePathname();

  if (pathname === '/login') {
    return <>{children}</>;
  }

  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex min-h-screen w-full flex-col bg-[#f0f4f8] md:flex-row">
        <AppSidebar />
        <SidebarInset className="min-w-0 bg-[#f0f4f8]">
          <HeaderLayout />
          <div className="mx-auto w-full max-w-6xl flex-1 px-3 pt-3.5 pb-6 sm:px-6 sm:pt-6 md:pb-8">{children}</div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
