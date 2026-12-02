'use client';

import LoadingState from '@/components/common/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { PermissionKey } from '@/types/permission.type';
import { ArrowLeft, Lock, LogIn } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AppSubjects, GroupSubject, type GroupSubjectObject } from '../casl/ability';
import { useAuth } from '../hook/use-auth';

interface PermissionGuardProps {
  permission: PermissionKey;
  /** `anyGroup`: cho qua khi có quyền này trên ít nhất một nhóm (hoặc toàn hệ thống). Mặc định kiểm tra theo `'App'`. */
  scope?: 'app' | 'anyGroup';
  children: ReactNode;
}

/**
 * Chặn truy cập trực tiếp các trang yêu cầu đăng nhập hoặc quyền cụ thể.
 * Dùng CASL `ability.can(permission, 'App')` để kiểm tra.
 */
export function PermissionGuard({ permission, scope = 'app', children }: PermissionGuardProps) {
  const { ability, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingState />;
  }

  // Kiểm tra theo tên chủ thể (không kèm id) thì CASL bỏ qua điều kiện `{ id }`, nên đúng khi có quyền trên bất kỳ nhóm nào.
  const allowed: boolean =
    scope === 'anyGroup'
      ? ability.can(permission, GroupSubject as unknown as GroupSubjectObject)
      : ability.can(permission, AppSubjects);
  if (allowed) {
    return <>{children}</>;
  }

  return (
    <Card className="mx-auto mt-6 max-w-md">
      <CardHeader>
        <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <Lock className="size-5" />
        </div>
        <CardTitle>{isAuthenticated ? 'Không đủ quyền truy cập' : 'Yêu cầu đăng nhập'}</CardTitle>
        <CardDescription>
          {isAuthenticated
            ? 'Tài khoản của bạn chưa được cấp quyền sử dụng chức năng này. Liên hệ Trưởng nhóm để được phân quyền.'
            : 'Chức năng này chỉ dành cho quản trị viên đã đăng nhập. Thành viên vẫn có thể xem Thống kê & Lịch sử công khai.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {!isAuthenticated && (
          <Button nativeButton={false} render={<Link href="/login" />} className="bg-[#0a6c44] text-white hover:bg-[#075334]">
            <LogIn className="size-4" />
            Đăng nhập
          </Button>
        )}
        <Button variant="outline" nativeButton={false} render={<Link href="/statistic" />}>
          <ArrowLeft className="size-4" />
          Về trang Thống kê
        </Button>
      </CardContent>
    </Card>
  );
}
