'use client';

import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useConnectionStore, type CloudStatus, type ConnectionState } from '@/stores/connection.store';
import { cn } from 'cn';
import {
  Calculator,
  ChartColumn,
  ChevronRight,
  CloudOff,
  History,
  LoaderCircle,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

/**
 * Sidebar Menu Desktop (≥ 768px) xây dựng trên chuẩn shadcn Sidebar primitives.
 * Hỗ trợ thu nhỏ dạng icon rail (collapsible="icon"), tooltip tự động,
 * phím tắt (Cmd+B / Ctrl+B), SidebarRail, và tự động đồng bộ cookie state.
 */
export default function AppSidebar() {
  const pathname: string = usePathname();
  const { isMobile, setOpenMobile, toggleSidebar, state, setOpen } = useSidebar();
  const cloudStatus: CloudStatus = useConnectionStore((state: ConnectionState) => state.cloudStatus);
  const retryConnection: VoidFunction = useConnectionStore((state: ConnectionState) => state.retryConnection);

  const isSettingsActive = pathname.startsWith('/settings');
  const [isSettingsOpen, setIsSettingsOpen] = useState(true);

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-white select-none">
      {/* Header: Brand & Gemini-style Collapse/Expand Toggle */}
      <SidebarHeader className="border-b border-sidebar-border/60 p-2">
        {/* Khi mở rộng (Expanded - giống ảnh 1): Logo + Brand bên trái, Nút toggle bên phải với tooltip "Đóng thanh bên" */}
        <div className="flex items-center justify-between gap-2 px-1 py-0.5 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#f6c343] p-1 shadow-xs"
              title="CLB Cầu Lông"
            >
              <Image
                src="/badminton-icon.png"
                alt="CLB Cầu Lông"
                width={32}
                height={32}
                className="size-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-gray-900 tracking-tight truncate">CLB Cầu Lông</span>
              <span className="text-[10px] text-gray-500 font-normal truncate">Chia tiền &amp; quản lý</span>
            </div>
          </div>

          <Tooltip>
            <TooltipTrigger
              onClick={toggleSidebar}
              aria-label="Đóng thanh bên"
              className="group/toggle flex size-9 shrink-0 items-center justify-center rounded-full text-gray-600 hover:bg-[#e9eef6] hover:text-gray-900 active:scale-90 transition-all duration-200 ease-out cursor-pointer"
            >
              <PanelLeftClose className="size-4.5 transition-transform duration-200 group-hover/toggle:scale-110" />
            </TooltipTrigger>
            <TooltipContent
              side="right"
              align="center"
              className="rounded-lg bg-gray-950 px-2.5 py-1 text-xs font-medium text-white shadow-md"
            >
              Đóng thanh bên
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Khi thu nhỏ (Collapsed - giống ảnh 2 & 3): Chỉ 1 ô duy nhất, logo tự biến thành nút toggle khi hover kèm tooltip "Mở thanh bên" */}
        <div className="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:items-center py-0.5">
          <Tooltip>
            <TooltipTrigger
              onClick={toggleSidebar}
              aria-label="Mở thanh bên"
              className="group/toggle relative flex size-10 items-center justify-center rounded-full hover:bg-[#e9eef6] active:scale-90 transition-all duration-200 ease-out cursor-pointer"
            >
              {/* Bình thường (ảnh 2): hiển thị logo tròn */}
              <div className="flex size-7.5 items-center justify-center rounded-full bg-[#f6c343] p-1 shadow-xs transition-all duration-200 ease-out group-hover/toggle:scale-75 group-hover/toggle:opacity-0">
                <Image
                  src="/badminton-icon.png"
                  alt="CLB Cầu Lông"
                  width={30}
                  height={30}
                  className="size-full object-contain"
                  priority
                />
              </div>

              {/* Khi hover (ảnh 3): đổi thành icon mở thanh bên với vòng tròn hover mềm mại giống Gemini */}
              <PanelLeftOpen className="absolute size-5 text-gray-700 opacity-0 scale-75 transition-all duration-200 ease-out group-hover/toggle:scale-100 group-hover/toggle:opacity-100" />
            </TooltipTrigger>
            <TooltipContent
              side="right"
              align="center"
              className="rounded-lg bg-gray-950 px-2.5 py-1 text-xs font-medium text-white shadow-md"
            >
              Mở thanh bên
            </TooltipContent>
          </Tooltip>
        </div>
      </SidebarHeader>

      {/* Content: Main Menu & Settings */}
      <SidebarContent>
        {/* Nhóm Quản lý */}
        <SidebarGroup>
          <SidebarGroupLabel>Quản lý</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/statistics" />}
                  isActive={pathname.startsWith('/statistics')}
                  onClick={closeMobile}
                  tooltip="Thống kê"
                  className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                >
                  <ChartColumn />
                  <span>Thống kê</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/calculator" />}
                  isActive={pathname.startsWith('/calculator')}
                  onClick={closeMobile}
                  tooltip="Tính tiền buổi chơi"
                  className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                >
                  <Calculator />
                  <span>Tính tiền buổi chơi</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/history" />}
                  isActive={pathname.startsWith('/history')}
                  onClick={closeMobile}
                  tooltip="Lịch sử buổi chơi"
                  className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                >
                  <History />
                  <span>Lịch sử buổi chơi</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarSeparator />

        {/* Nhóm Cài đặt dạng Collapsible theo thiết kế */}
        <SidebarGroup>
          <SidebarGroupLabel>Hệ thống</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={isSettingsOpen} onOpenChange={setIsSettingsOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    tooltip="Cài đặt"
                    isActive={isSettingsActive}
                    onClick={() => {
                      if (state === 'collapsed') {
                        setOpen(true);
                        setIsSettingsOpen(true);
                      } else {
                        setIsSettingsOpen((prev) => !prev);
                      }
                    }}
                    className="justify-between data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="size-4" />
                      <span>Cài đặt</span>
                    </div>
                    <ChevronRight
                      className={cn(
                        'size-4 text-gray-400 transition-transform duration-200 group-data-[collapsible=icon]:hidden',
                        isSettingsOpen && 'rotate-90 text-gray-700',
                      )}
                    />
                  </SidebarMenuButton>

                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton
                          render={<Link href="/settings/groups" />}
                          isActive={pathname.startsWith('/settings/groups')}
                          onClick={closeMobile}
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold text-gray-600 hover:text-gray-900"
                        >
                          <span>Nhóm chơi</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>

                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton
                          render={<Link href="/settings/courts" />}
                          isActive={pathname.startsWith('/settings/courts')}
                          onClick={closeMobile}
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold text-gray-600 hover:text-gray-900"
                        >
                          <span>Sân cầu lông</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>

                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton
                          render={<Link href="/settings/shuttlecocks" />}
                          isActive={pathname.startsWith('/settings/shuttlecocks')}
                          onClick={closeMobile}
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold text-gray-600 hover:text-gray-900"
                        >
                          <span>Quả cầu</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Footer: Trạng thái cơ sở dữ liệu Cloud */}
      <SidebarFooter className="border-t border-sidebar-border/60 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            {/* Expanded view */}
            <div className="flex flex-col gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-2.5 group-data-[collapsible=icon]:hidden text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Cơ sở dữ liệu</span>
                <SidebarCloudBadge status={cloudStatus} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {cloudStatus === 'online'
                  ? 'Đồng bộ Supabase thời gian thực.'
                  : cloudStatus === 'connecting'
                    ? 'Đang kiểm tra kết nối Cloud...'
                    : 'Mất kết nối máy chủ Cloud.'}
              </p>
              {cloudStatus === 'offline' && (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={retryConnection}
                  className="w-full text-destructive border-destructive/30 hover:bg-destructive/10 cursor-pointer"
                >
                  <RefreshCw className="size-3" /> Thử kết nối lại
                </Button>
              )}
            </div>

            {/* Collapsed view (icon-only with tooltip) */}
            <div className="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
              <SidebarMenuButton
                size="default"
                tooltip={
                  cloudStatus === 'online'
                    ? 'Supabase: Đã kết nối'
                    : cloudStatus === 'connecting'
                      ? 'Supabase: Đang kết nối...'
                      : 'Supabase: Mất kết nối (Click để thử lại)'
                }
                onClick={cloudStatus === 'offline' ? retryConnection : undefined}
                className="justify-center cursor-pointer"
              >
                {cloudStatus === 'connecting' ? (
                  <LoaderCircle className="size-4 animate-spin text-amber-600" />
                ) : cloudStatus === 'online' ? (
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                ) : (
                  <RefreshCw className="size-4 text-destructive" />
                )}
              </SidebarMenuButton>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      {/* Rail cho phép click / kéo thả để thu phóng sidebar */}
      <SidebarRail />
    </Sidebar>
  );
}

function SidebarCloudBadge({ status }: { status: CloudStatus }) {
  if (status === 'connecting') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 border border-amber-200">
        <LoaderCircle className="size-2.5 animate-spin" /> Kết nối...
      </span>
    );
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 border border-emerald-200">
        <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" /> Online
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700 border border-red-200">
      <CloudOff className="size-2.5" /> Offline
    </span>
  );
}
