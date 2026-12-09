'use client';

import { Can, useAppAbility, useAuth } from '@/auth';
import RoleBadge from '@/components/common/RoleBadge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { cn } from 'cn';
import { isNil } from 'lodash';
import {
  BadgeCheck,
  Calculator,
  ChartColumn,
  CloudOff,
  Feather,
  History,
  LogIn,
  LogOut,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCog,
  UserGroup,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Thực thể của các mục trong nhóm "Cài đặt": hiện nhóm này khi sửa được ít nhất một loại. */
const SETTINGS_SUBJECTS = ['MemberTitle', 'Group', 'Shuttlecock', 'Court'] as const;
/** Thực thể của các mục trong nhóm "Quản trị". */
const ADMINISTRATION_SUBJECTS = ['Role', 'Account'] as const;

/**
 * Sidebar Menu Desktop (≥ 768px) xây dựng trên chuẩn shadcn Sidebar primitives.
 * Hỗ trợ thu nhỏ dạng icon rail (collapsible="icon"), tooltip tự động,
 * phím tắt (Cmd+B / Ctrl+B) và tự động đồng bộ cookie state.
 * Không dùng SidebarRail: dải bấm vô hình ở mép sidebar khó nhận ra, đã có nút mở / đóng ở đầu sidebar.
 */
export default function AppSidebar() {
  const pathname: string = usePathname();
  const { isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const { user, profile, role, memberships, isAuthenticated, isLoading: authLoading, signOut } = useAuth();
  const ability = useAppAbility();
  const cloudStatus: CloudStatus = useConnectionStore((state: ConnectionState) => state.cloudStatus);
  const retryConnection: VoidFunction = useConnectionStore((state: ConnectionState) => state.retryConnection);

  const hasAnySettingsPermission: boolean = SETTINGS_SUBJECTS.some((subjectType) => ability.can('update', subjectType));
  const hasAnyAdministrationPermission: boolean = ADMINISTRATION_SUBJECTS.some((subjectType) =>
    ability.can('update', subjectType),
  );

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
                <Can I="create" a="Session">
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

        <>
          {hasAnySettingsPermission && (
            <>
              <SidebarSeparator />

              {/* Nhóm Cài đặt: tách riêng từng mục kèm icon */}
              <SidebarGroup>
                <SidebarGroupLabel>Cài đặt</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <Can I="update" a="MemberTitle">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/title" />}
                          isActive={pathname.startsWith('/settings/title')}
                          onClick={closeMobile}
                          tooltip="Chức danh"
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                        >
                          <BadgeCheck />
                          <span>Chức danh</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </Can>

                    <Can I="update" a="Group">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/group" />}
                          isActive={pathname.startsWith('/settings/group')}
                          onClick={closeMobile}
                          tooltip="Nhóm chơi"
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                        >
                          <UserGroup /> Nhóm chơi
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </Can>

                    <Can I="update" a="Shuttlecock">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/shuttlecock" />}
                          isActive={pathname.startsWith('/settings/shuttlecock')}
                          onClick={closeMobile}
                          tooltip="Quả cầu"
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                        >
                          <Feather />
                          <span>Quả cầu</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </Can>

                    <Can I="update" a="Court">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/court" />}
                          isActive={pathname.startsWith('/settings/court')}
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

          {hasAnyAdministrationPermission && (
            <>
              <SidebarSeparator />

              {/* Nhóm hệ thống */}
              <SidebarGroup>
                <SidebarGroupLabel>Quản trị</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    <Can I="update" a="Role">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/role" />}
                          isActive={pathname.startsWith('/settings/role')}
                          onClick={closeMobile}
                          tooltip="Phân quyền"
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                        >
                          <ShieldCheck /> Phân quyền
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </Can>
                    <Can I="update" a="Account">
                      <SidebarMenuItem>
                        <SidebarMenuButton
                          render={<Link href="/settings/account" />}
                          isActive={pathname.startsWith('/settings/account')}
                          onClick={closeMobile}
                          tooltip="Tài khoản"
                          className="data-active:bg-emerald-50 data-active:text-[#0a6c44] data-active:font-semibold"
                        >
                          <UserCog /> Tài khoản
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    </Can>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </>
          )}
        </>
      </SidebarContent>

      {/* Footer: Tài khoản & Trạng thái cơ sở dữ liệu Cloud */}
      <SidebarFooter className="border-t border-sidebar-border/60 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            {authLoading ? (
              <>
                <div className="mb-1.5 flex items-center gap-2 p-2 group-data-[collapsible=icon]:hidden">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Skeleton className="h-3.5 w-24" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="size-8 shrink-0 rounded-md" />
                </div>
                <div className="mb-1 hidden justify-center group-data-[collapsible=icon]:flex">
                  <Skeleton className="size-8 rounded-md" />
                </div>
              </>
            ) : isAuthenticated ? (
              <>
                <div className="mb-1.5 flex items-center gap-2 p-2 group-data-[collapsible=icon]:hidden">
                  {/* Chưa có ảnh đại diện: dùng chữ cái đầu của email. */}
                  <Avatar size="sm" aria-hidden className="rounded-lg after:rounded-lg">
                    <AvatarFallback className="rounded-lg bg-emerald-100 text-sm font-semibold text-emerald-800">
                      {(user?.email?.charAt(0) || '?').toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                    <span className="truncate text-sm font-semibold text-gray-900">{profile?.display_name || user?.email}</span>
                    {profile?.display_name && <span className="truncate text-xs text-gray-600">{user?.email}</span>}
                    {role && <RoleBadge name={role.name} color={role.color} icon={role.icon} className="mt-0.5 w-fit" />}
                    {/* Chức danh theo từng nhóm đã liên kết (chỉ nhóm có gán chức danh). */}
                    {memberships
                      .filter((membership) => !isNil(membership.member_titles))
                      .map((membership) => (
                        <span key={membership.id} className="mt-1 flex min-w-0 flex-col items-start gap-0.5">
                          <RoleBadge
                            name={membership.member_titles?.name}
                            color={membership.member_titles?.color}
                            icon={membership.member_titles?.icon}
                            className="max-w-full"
                          />
                        </span>
                      ))}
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
                    onClick={signOut}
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

          {/* Chỉ báo khi mất kết nối (lúc bình thường không cần hiện); thanh trên cùng của điện thoại đã có trạng thái riêng. */}
          {cloudStatus === 'offline' && (
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={retryConnection}
                tooltip="Mất kết nối máy chủ. Bấm để thử lại"
                className="cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <CloudOff className="size-4" aria-hidden />
                <span>Mất kết nối · Thử lại</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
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
