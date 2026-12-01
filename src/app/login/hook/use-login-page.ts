'use client';

import { useAuth } from '@/auth';
import { toast } from '@/components/ui/toast';
import { errorMessage } from '@/utils/error.util';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { LoginFormValues } from '../schema/login.schema';

/** State và logic xử lý đăng nhập cho trang `/login`. */
export function useLoginPage() {
  const router = useRouter();
  const { signIn, isAuthenticated, isLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/statistic');
    }
  }, [isAuthenticated, isLoading, router]);

  async function handleLogin(values: LoginFormValues): Promise<void> {
    setSubmitError(null);
    try {
      await signIn(values.email.trim(), values.password);
      toast.add({ type: 'success', title: 'Đăng nhập thành công' });
      router.replace('/statistic');
    } catch (err) {
      setSubmitError(mapAuthError(errorMessage(err)));
    }
  }

  return {
    showPassword,
    toggleShowPassword: () => setShowPassword((prev) => !prev),
    submitError,
    isCheckingSession: isLoading,
    handleLogin,
  };
}

function mapAuthError(raw: string): string {
  if (/invalid login credentials/i.test(raw)) {
    return 'Email hoặc mật khẩu không đúng.';
  }
  if (/email not confirmed/i.test(raw)) {
    return 'Tài khoản chưa được xác nhận email.';
  }
  if (/too many requests/i.test(raw)) {
    return 'Thử đăng nhập quá nhiều lần, vui lòng đợi một lát.';
  }
  return raw;
}
