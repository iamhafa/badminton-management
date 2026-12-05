'use client';

import LoadingState from '@/components/common/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { errorMessage } from '@/utils/error.util';
import { isNil } from 'lodash';
import { AlertCircle, ArrowLeft, Lock, LogIn, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { AppAbilities } from '../casl/ability';
import { useAppAbility } from '../casl/react';
import { useAuth } from '../hook/use-auth';

/** Mỗi cặp hợp lệ của `AppAbilities` thành `{ I, a }`, nên `I` chỉ nhận hành động hợp lệ với `a` đã chọn. */
type GuardCheck<T extends AppAbilities = AppAbilities> = T extends [infer Action, infer Subject]
  ? { I: Action; a: Extract<Subject, string> }
  : never;

type PermissionGuardProps = GuardCheck & { children: ReactNode };

/**
 * Chặn truy cập trực tiếp các trang yêu cầu đăng nhập hoặc quyền cụ thể, ví dụ `<PermissionGuard I="update" a="Court">`.
 * Kiểm tra trên loại thực thể (không phải một bản ghi), nên nghĩa là "làm được với ít nhất một bản ghi":
 * quy tắc có điều kiện (vd chỉ vài nhóm) vẫn cho qua.
 */
export function PermissionGuard({ children, ...check }: PermissionGuardProps) {
  const { isAuthenticated, isLoading, profileError, retryProfile } = useAuth();
  const ability = useAppAbility();

  if (isLoading) {
    return <LoadingState />;
  }

  if (isAuthenticated && !isNil(profileError)) {
    return (
      <Card className="mx-auto mt-6 max-w-md">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-red-100 text-red-700">
            <AlertCircle className="size-5" />
          </div>
          <CardTitle>Không tải được quyền tài khoản</CardTitle>
          <CardDescription>{errorMessage(profileError)}</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" onClick={retryProfile} className="bg-[#0a6c44] text-white hover:bg-[#075334]">
            <RotateCcw className="size-4" />
            Thử lại
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/statistic" />}>
            <ArrowLeft className="size-4" />
            Về trang Thống kê
          </Button>
        </CardContent>
      </Card>
    );
  }

  // `check` là một cặp hợp lệ của `AppAbilities`; TypeScript không tự nối `I` với `a` qua union nên ép về tham số của `can`.
  const allowed: boolean = ability.can(...([check.I, check.a] as Parameters<typeof ability.can>));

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
