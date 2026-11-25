'use client';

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
    <header className="sticky top-0 z-20 w-full bg-[#0a6c44] shadow-md border-b border-[#085a38] md:hidden">
      {/* Subtle diagonal pinstripe overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: 'repeating-linear-gradient(45deg, #000, #000 6px, transparent 6px, transparent 12px)',
        }}
      />

      <div className="relative mx-auto flex max-w-6xl items-center justify-between px-3 py-2 sm:px-4 sm:py-2.5">
        {/* Left: Sidebar trigger & Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <SidebarTrigger className="text-white hover:bg-[#075334] hover:text-white -ml-1 size-8.5 rounded-lg cursor-pointer" />
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f6c343] p-1 shadow-sm">
            <Image
              src="/badminton-icon.png"
              alt="CLB Cầu Lông"
              width={40}
              height={40}
              className="size-full object-contain"
              priority
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-bold text-white tracking-tight truncate">CLB Cầu Lông</span>
            <span className="text-[10px] text-emerald-100/90 font-normal truncate">Chia tiền &amp; quản lý</span>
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
      <span className="inline-flex items-center gap-1 rounded-full bg-[#075334] px-2 py-0.5 text-[10px] sm:text-[11px] text-emerald-200 border border-emerald-600/40">
        <LoaderCircle className="size-3 animate-spin text-emerald-300" />
        <span className="hidden sm:inline">Đang kết nối...</span>
        <span className="sm:hidden">Kết nối...</span>
      </span>
    );
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#075334] px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] text-emerald-100 border border-emerald-600/40 font-medium">
        <Cloud className="size-3.5 text-emerald-400 shrink-0" />
        <span className="hidden sm:inline">Đã kết nối Cloud (Supabase)</span>
        <span className="sm:hidden">Online</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-1 rounded-full bg-red-950/80 px-2 py-0.5 text-[10px] sm:text-[11px] text-red-200 border border-red-500/50 hover:bg-red-900 transition-colors"
      title="Bấm để thử kết nối lại"
    >
      <CloudOff className="size-3" />
      <span className="hidden sm:inline">Mất kết nối (thử lại)</span>
      <span className="sm:hidden">Offline (thử lại)</span>
    </button>
  );
}
