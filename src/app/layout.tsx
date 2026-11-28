import ConfirmDialog from '@/components/common/ConfirmDialog';
import AppSidebar from '@/components/layout/AppSidebar';
import HeaderLayout from '@/components/layout/HeaderLayout';
import QueryProvider from '@/components/provider/QueryProvider';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Toaster } from '@/components/ui/toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import '@/styles/globals.css';
import { cn } from 'cn';
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';

// Inter có bộ ký tự tiếng Việt; gán vào --font-sans để shadcn dùng làm font mặc định.
const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin', 'vietnamese'],
});

export const metadata: Metadata = {
  title: 'CLB Cầu Lông - Quản lý chi phí',
  description: 'Tính tiền sân, cầu, nước và quản lý thành viên CLB cầu lông',
  authors: [{ name: 'Nguyễn Cao Sang' }],
  // Bộ favicon trong public/favicon/: .ico cho trình duyệt cũ, PNG 16/32 cho tab, apple-touch-icon cho iOS,
  // android-chrome 192/512 khai báo trong site.webmanifest (Android, cài lên màn hình chính).
  icons: {
    icon: [
      { url: '/favicon/favicon.ico', sizes: 'any' },
      { url: '/favicon/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/favicon/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
  manifest: '/favicon/site.webmanifest',
};

// Màu thanh địa chỉ / thanh trạng thái trên điện thoại: trắng, cùng màu header điện thoại và `theme_color` của manifest.
export const viewport: Viewport = {
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" className={cn('h-full antialiased font-sans', inter.variable)}>
      <body className="min-h-full flex flex-col">
        <QueryProvider>
          <TooltipProvider>
            <SidebarProvider defaultOpen={true}>
              <div className="flex min-h-screen w-full flex-col md:flex-row bg-[#f0f4f8]">
                <AppSidebar />
                <SidebarInset className="min-w-0 bg-[#f0f4f8]">
                  <HeaderLayout />
                  <div className="mx-auto w-full max-w-6xl flex-1 px-3 pt-3.5 pb-6 sm:px-6 sm:pt-6 md:pb-8">{children}</div>
                </SidebarInset>
              </div>
            </SidebarProvider>
          </TooltipProvider>
        </QueryProvider>
        <ConfirmDialog />
        {/* App đang dùng giao diện sáng nên cố định theme="light" cho thông báo. */}
        <Toaster />
      </body>
    </html>
  );
}
