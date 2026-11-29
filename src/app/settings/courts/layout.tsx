import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function CourtsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard permission="court:manage">{children}</PermissionGuard>
    </>
  );
}
