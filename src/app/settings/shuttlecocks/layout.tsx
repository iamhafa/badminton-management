import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function ShuttlecocksLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard permission="shuttlecock:manage">{children}</PermissionGuard>
    </>
  );
}
