import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function TitlesLayout({ children }: { children: ReactNode }) {
  return <PermissionGuard permission="role:manage">{children}</PermissionGuard>;
}
