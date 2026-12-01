'use client';

import { FieldError } from '@/components/form/FieldError';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import LoginCourtPanel from './components/LoginCourtPanel';
import { useLoginPage } from './hook/use-login-page';
import { loginFormSchema, type LoginFormValues } from './schema/login.schema';

export default function LoginPage() {
  const uid: string = useId();
  const { showPassword, toggleShowPassword, submitError, isCheckingSession, handleLogin } = useLoginPage();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
    mode: 'onTouched',
  });

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#f0f4f8] p-4 sm:p-6">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm md:grid-cols-[1.05fr_1fr]">
        <LoginCourtPanel />

        <div className="flex flex-col justify-center p-6 sm:p-8 md:p-10">
          <div className="mb-6 flex flex-col gap-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-gray-900">Đăng nhập quản trị</h1>
            <p className="text-sm text-muted-foreground">Nhập email và mật khẩu được cấp để mở quyền thao tác.</p>
          </div>

          <form onSubmit={handleSubmit(handleLogin)} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${uid}-email`} className="text-xs font-semibold text-gray-700">
                Email
              </Label>
              <Input
                id={`${uid}-email`}
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="admin@clbcaulong.vn"
                aria-invalid={!!errors.email}
                {...register('email')}
              />
              <FieldError message={errors.email?.message} />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${uid}-password`} className="text-xs font-semibold text-gray-700">
                Mật khẩu
              </Label>
              <div className="relative">
                <Input
                  id={`${uid}-password`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={!!errors.password}
                  className="pr-10"
                  {...register('password')}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={toggleShowPassword}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-0.5 top-1/2 size-10 -translate-y-1/2 text-muted-foreground hover:bg-transparent hover:text-gray-900"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </Button>
              </div>
              <FieldError message={errors.password?.message} />
            </div>

            {submitError && (
              <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {submitError}
              </p>
            )}

            <Button
              type="submit"
              disabled={isSubmitting || isCheckingSession}
              className="mt-1 h-11 w-full cursor-pointer bg-[#0a6c44] font-semibold text-white hover:bg-[#075334]"
            >
              {isSubmitting || isCheckingSession ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  {isCheckingSession ? 'Đang kiểm tra phiên...' : 'Đang đăng nhập...'}
                </>
              ) : (
                'Đăng nhập'
              )}
            </Button>
          </form>

          <div className="mt-6 border-t border-gray-100 pt-5">
            <Link
              href="/statistic"
              className="inline-flex items-center gap-1.5 rounded-md py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-[#0a6c44] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Quay lại xem Thống kê không cần đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
