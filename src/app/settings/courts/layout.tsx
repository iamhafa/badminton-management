import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function CourtsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard I="update" a="Court">
        {children}
      </PermissionGuard>
    </>
  );
}
