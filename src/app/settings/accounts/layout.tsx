import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function AccountsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard I="update" a="Account">
        {children}
      </PermissionGuard>
    </>
  );
}
