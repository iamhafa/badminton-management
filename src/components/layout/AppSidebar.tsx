'use client';

import { useAuth, type AppAbility } from '@/auth';
import RoleBadge from '@/components/common/RoleBadge';
import { Button } from '@/components/ui/button';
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
  SidebarSeparator,
  useSidebar,
} from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useConnectionStore, type CloudStatus, type ConnectionState } from '@/stores/connection.store';
import { Can } from '@casl/react';
import { cn } from 'cn';
import {
  BadgeCheck,
  Calculator,
  ChartColumn,
  CloudOff,
  Feather,
  History,
  LoaderCircle,
  LogIn,
  LogOut,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldCheck,
  UserCog,
  UsersRound,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Sidebar Menu Desktop (≥ 768px) xây dựng trên chuẩn shadcn Sidebar primitives.
 * Hỗ trợ thu nhỏ dạng icon rail (collapsible="icon"), tooltip tự động,
 * phím tắt (Cmd+B / Ctrl+B) và tự động đồng bộ cookie state.
 * Không dùng SidebarRail: dải bấm vô hình ở mép sidebar khó nhận ra, đã có nút mở / đóng ở đầu sidebar.
 */
export default function AppSidebar() {
  const pathname: string = usePathname();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const { user, profile, role, ability, isAuthenticated, isLoading: authLoading, signOut } = useAuth();
  const cloudStatus: CloudStatus = useConnectionStore((state: ConnectionState) => state.cloudStatus);
  const retryConnection: VoidFunction = useConnectionStore((state: ConnectionState) => state.retryConnection);

  const hasAnySettingsPermission =
    ability.can('group:manage', 'App') ||
    ability.can('role:manage', 'App') ||
    ability.can('court:manage', 'App') ||
    ability.can('shuttlecock:manage', 'App');

  const isAdminPermission: boolean = ability.can('role:manage', 'App');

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
              className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-amber-50 to-emerald-50 ring-1 ring-amber-200/70 size-9 p-0.5"
              title="CLB Cầu Lông"
            >
              <Image
                src="/favicon/android-chrome-192x192.png"
                alt="CLB Cầu Lông"
                width={32}
                height={32}
                className="size-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-gray-900 tracking-tight truncate">CLB Cầu Lông</span>
              <span className="text-xs text-gray-500 font-normal truncate">Chia tiền &amp; quản lý</span>
            </div>
          </div>

          <Tooltip>
            <TooltipTrigger
              onClick={toggleSidebar}
              aria-label="Đóng thanh bên"
              className="group/toggle flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-600 transition-all duration-200 ease-out hover:bg-[#e9eef6] hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
            >
              <PanelLeftClose className="size-4.5 transition-transform duration-200 group-hover/toggle:scale-110" aria-hidden />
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

        {/* Khi thu nhỏ (Collapsed - giống ảnh 2 & 3): Chỉ 1 ô duy nhất, logo tự biến thành nút toggle khi hover/focus kèm tooltip "Mở thanh bên" */}
        <div className="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:items-center py-0.5">
          <Tooltip>
            <TooltipTrigger
              onClick={toggleSidebar}
              aria-label="Mở thanh bên"
              className="group/toggle relative flex size-10 cursor-pointer items-center justify-center rounded-full transition-all duration-200 ease-out hover:bg-[#e9eef6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90"
            >
              {/* Bình thường (ảnh 2): hiển thị logo tròn */}
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-linear-to-br from-amber-50 to-emerald-50 p-0.5 ring-1 ring-amber-200/70 transition-all duration-200 ease-out group-hover/toggle:scale-75 group-hover/toggle:opacity-0 group-focus-visible/toggle:scale-75 group-focus-visible/toggle:opacity-0">
                <Image
                  src="/favicon/android-chrome-192x192.png"
                  alt="CLB Cầu Lông"
                  width={30}
                  height={30}
                  className="size-full object-contain"
                  priority
                />
              </div>

              {/* Khi hover/focus (ảnh 3): đổi thành icon mở thanh bên với vòng tròn hover mềm mại giống Gemini */}
              <PanelLeftOpen
                className="absolute size-5 scale-75 text-gray-700 opacity-0 transition-all duration-200 ease-out group-hover/toggle:scale-100 group-hover/toggle:opacity-100 group-focus-visible/toggle:scale-100 group-focus-visible/toggle:opacity-100"
                aria-hidden
              />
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
        {/* Nhóm Hoạt động */}
        <SidebarGroup>
          <SidebarGroupLabel>Hoạt động</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/statistic" />}
                  isActive={pathname.startsWith('/statistic')}
                  onClick={closeMobile}
                  tooltip="Thống kê"
                  className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                >
                  <ChartColumn />
                  <span>Thống kê</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {authLoading ? (
                <SidebarMenuItem>
                  <SidebarItemSkeleton widthClass="w-20" />
                </SidebarMenuItem>
              ) : (
                <Can<AppAbility> I="session:write" a="App">
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      render={<Link href="/calculator" />}
                      isActive={pathname.startsWith('/calculator')}
                      onClick={closeMobile}
                      tooltip="Tính tiền"
                      className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                    >
                      <Calculator />
                      <span>Tính tiền</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </Can>
              )}

              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href="/history" />}
                  isActive={pathname.startsWith('/history')}
                  onClick={closeMobile}
                  tooltip="Lịch sử"
                  className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                >
                  <History />
                  <span>Lịch sử</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {authLoading ? (
          <>
            <SidebarSeparator />
            <SidebarGroup aria-busy="true" aria-label="Đang tải danh mục cài đặt">
              <SidebarGroupLabel>Cài đặt</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-24" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-16" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-28" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-20" />
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarSeparator />
            <SidebarGroup aria-busy="true" aria-label="Đang tải danh mục quản trị">
              <SidebarGroupLabel>Quản trị</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-24" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarItemSkeleton widthClass="w-16" />
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        ) : (
          <>
            {hasAnySettingsPermission && (
              <>
                <SidebarSeparator />

                {/* Nhóm Cài đặt: tách riêng từng mục kèm icon */}
                <SidebarGroup>
                  <SidebarGroupLabel>Cài đặt</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <Can<AppAbility> I="role:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/titles" />}
                            isActive={pathname.startsWith('/settings/titles')}
                            onClick={closeMobile}
                            tooltip="Chức danh"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <BadgeCheck />
                            <span>Chức danh</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>

                      <Can<AppAbility> I="group:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/groups" />}
                            isActive={pathname.startsWith('/settings/groups')}
                            onClick={closeMobile}
                            tooltip="Nhóm chơi"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <UsersRound />
                            <span>Nhóm chơi</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>

                      <Can<AppAbility> I="shuttlecock:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/shuttlecocks" />}
                            isActive={pathname.startsWith('/settings/shuttlecocks')}
                            onClick={closeMobile}
                            tooltip="Quả cầu"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <Feather />
                            <span>Quả cầu</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>

                      <Can<AppAbility> I="court:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/courts" />}
                            isActive={pathname.startsWith('/settings/courts')}
                            onClick={closeMobile}
                            tooltip="Sân chơi"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <MapPin />
                            <span>Sân chơi</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </>
            )}

            {isAdminPermission && (
              <>
                <SidebarSeparator />

                {/* Nhóm hệ thống */}
                <SidebarGroup>
                  <SidebarGroupLabel>Quản trị</SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      <Can<AppAbility> I="role:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/roles" />}
                            isActive={pathname.startsWith('/settings/roles')}
                            onClick={closeMobile}
                            tooltip="Phân quyền"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <ShieldCheck />
                            <span>Phân quyền</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>
                      <Can<AppAbility> I="role:manage" a="App">
                        <SidebarMenuItem>
                          <SidebarMenuButton
                            render={<Link href="/settings/accounts" />}
                            isActive={pathname.startsWith('/settings/accounts')}
                            onClick={closeMobile}
                            tooltip="Tài khoản"
                            className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                          >
                            <UserCog />
                            <span>Tài khoản</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      </Can>
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              </>
            )}
          </>
        )}
      </SidebarContent>

      {/* Footer: Tài khoản & Trạng thái cơ sở dữ liệu Cloud */}
      <SidebarFooter className="border-t border-sidebar-border/60 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            {authLoading ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-sidebar-border bg-white p-2 group-data-[collapsible=icon]:hidden">
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="size-8 shrink-0 rounded-md" />
                </div>
                <div className="mb-1 hidden justify-center group-data-[collapsible=icon]:flex">
                  <Skeleton className="size-8 rounded-md" />
                </div>
              </>
            ) : isAuthenticated ? (
              <>
                <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-sidebar-border bg-white p-2 group-data-[collapsible=icon]:hidden">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate text-xs font-semibold text-gray-900">
                      {profile?.display_name || user?.email || 'Tài khoản'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <RoleBadge name={role?.name ?? 'Chưa phân quyền'} color={role?.color} icon={role?.icon} />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={signOut}
                    aria-label="Đăng xuất"
                    title="Đăng xuất"
                    className="size-10 shrink-0 cursor-pointer text-muted-foreground hover:text-destructive md:size-8"
                  >
                    <LogOut className="size-4" aria-hidden />
                  </Button>
                </div>

                <div className="mb-1 hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
                  <SidebarMenuButton
                    tooltip={`Đăng xuất (${profile?.display_name || user?.email || 'Admin'})`}
                    aria-label="Đăng xuất"
                    onClick={() => void signOut()}
                    className="justify-center text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <LogOut className="size-4" aria-hidden />
                  </SidebarMenuButton>
                </div>
              </>
            ) : (
              <SidebarMenuButton
                render={<Link href="/login" />}
                onClick={closeMobile}
                tooltip="Đăng nhập quản trị"
                className="mb-1.5 bg-emerald-50/70 text-[#0a6c44] font-medium hover:bg-emerald-100/80 hover:text-[#075334]"
              >
                <LogIn className="size-4" />
                <span>Đăng nhập quản trị</span>
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>

          <SidebarMenuItem>
            {/* Expanded view */}
            <div className="flex flex-col gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-2.5 group-data-[collapsible=icon]:hidden text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Cơ sở dữ liệu</span>
                <SidebarCloudBadge status={cloudStatus} />
              </div>
              <p className="text-xs text-muted-foreground">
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
                  className="h-10 w-full cursor-pointer border-destructive/30 text-destructive hover:bg-destructive/10 md:h-7"
                >
                  <RefreshCw className="size-3" aria-hidden /> Thử kết nối lại
                </Button>
              )}
            </div>

            {/* Collapsed view (icon-only with tooltip) */}
            <div className="hidden group-data-[collapsible=icon]:flex group-data-[collapsible=icon]:justify-center">
              <SidebarMenuButton
                size="default"
                aria-label={
                  cloudStatus === 'online'
                    ? 'Supabase: Đã kết nối'
                    : cloudStatus === 'connecting'
                      ? 'Supabase: Đang kết nối'
                      : 'Supabase: Mất kết nối, bấm để thử lại'
                }
                tooltip={
                  cloudStatus === 'online'
                    ? 'Supabase: Đã kết nối'
                    : cloudStatus === 'connecting'
                      ? 'Supabase: Đang kết nối...'
                      : 'Supabase: Mất kết nối (Click để thử lại)'
                }
                onClick={cloudStatus === 'offline' ? retryConnection : undefined}
                className={cn('justify-center', cloudStatus === 'offline' && 'cursor-pointer')}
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
    </Sidebar>
  );
}

function SidebarItemSkeleton({ widthClass }: { widthClass: string }) {
  return (
    <div className="flex h-8 items-center gap-2 rounded-md px-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
      <Skeleton className="size-4 shrink-0 rounded-md" />
      <Skeleton className={cn('h-3.5 group-data-[collapsible=icon]:hidden', widthClass)} />
    </div>
  );
}

function SidebarCloudBadge({ status }: { status: CloudStatus }) {
  if (status === 'connecting') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
        <LoaderCircle className="size-2.5 animate-spin" aria-hidden /> Kết nối...
      </span>
    );
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> Online
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
      <CloudOff className="size-2.5" aria-hidden /> Offline
    </span>
  );
}
