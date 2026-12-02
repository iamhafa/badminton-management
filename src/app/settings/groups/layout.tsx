import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function GroupsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard permission="group:manage" scope="anyGroup">
        {children}
      </PermissionGuard>
    </>
  );
}
