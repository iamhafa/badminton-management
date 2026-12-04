import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function GroupsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard I="update" a="Group">
        {children}
      </PermissionGuard>
    </>
  );
}
