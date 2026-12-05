import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function RolesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard I="update" a="Role">
        {children}
      </PermissionGuard>
    </>
  );
}
