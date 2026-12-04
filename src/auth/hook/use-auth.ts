'use client';

import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '../provider/AuthProvider';

/** Truy cập trạng thái đăng nhập, hồ sơ và vai trò. Kiểm tra quyền dùng `useAppAbility()` hoặc `<Can>`. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    throw new Error('useAuth phải được gọi bên trong AuthProvider.');
  }
  return ctx;
}
