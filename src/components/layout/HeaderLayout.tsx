'use client';

import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type ConnectionState, useConnectionStore } from '@/stores/connection.store';
import { Cloud, CloudOff, LoaderCircle } from 'lucide-react';
import Image from 'next/image';

export type CloudStatus = 'connecting' | 'online' | 'offline';

interface HeaderProps {
  cloudStatus?: CloudStatus;
  onRetryConnection?: VoidFunction;
}

export default function HeaderLayout(props: HeaderProps) {
  const storeStatus: CloudStatus = useConnectionStore((state: ConnectionState) => state.cloudStatus);
  const storeRetry: VoidFunction = useConnectionStore((state: ConnectionState) => state.retryConnection);

  const cloudStatus: CloudStatus = props.cloudStatus ?? storeStatus;
  const onRetryConnection: VoidFunction = props.onRetryConnection ?? storeRetry;

  return (
    // Chỉ hiện trên điện thoại (desktop dùng AppSidebar); nền trắng, viền dưới cùng kiểu với sidebar.
    <header className="sticky top-0 z-20 w-full border-b border-sidebar-border bg-white shadow-xs md:hidden">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between px-3 py-2 sm:px-4 sm:py-2.5">
        {/* Left: Sidebar trigger & Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger className="-ml-1 size-11 cursor-pointer rounded-lg text-gray-600 hover:bg-[#e9eef6] hover:text-gray-900" />
          <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-amber-50 to-emerald-50 p-0.5 ring-1 ring-amber-200/70">
            <Image
              src="/favicon/android-chrome-192x192.png"
              alt="CLB Cầu Lông"
              width={40}
              height={40}
              className="size-full object-contain"
              priority
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-gray-900 tracking-tight truncate">CLB Cầu Lông</span>
            <span className="text-xs text-gray-500 font-normal truncate">Chia tiền &amp; quản lý</span>
          </div>
        </div>

        {/* Right: Cloud status */}
        <div>
          <CloudIndicator status={cloudStatus} onRetry={onRetryConnection} />
        </div>
      </div>
    </header>
  );
}

function CloudIndicator({ status, onRetry }: { status: CloudStatus; onRetry: () => void }) {
  if (status === 'connecting') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs text-gray-600">
        <LoaderCircle className="size-3 animate-spin text-gray-500" aria-hidden />
        <span className="hidden sm:inline">Đang kết nối...</span>
        <span className="sm:hidden">Kết nối...</span>
      </span>
    );
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        <Cloud className="size-3.5 shrink-0 text-emerald-600" aria-hidden />
        <span className="hidden sm:inline">Đã kết nối Cloud (Supabase)</span>
        <span className="sm:hidden">Online</span>
      </span>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      onClick={onRetry}
      className="min-h-10 rounded-full border-red-200 bg-red-50 px-3 text-xs font-medium text-red-700 hover:bg-red-100 hover:text-red-800 sm:min-h-7"
      title="Bấm để thử kết nối lại"
    >
      <CloudOff className="size-3.5" aria-hidden />
      <span className="hidden sm:inline">Mất kết nối (thử lại)</span>
      <span className="sm:hidden">Offline (thử lại)</span>
    </Button>
  );
}
