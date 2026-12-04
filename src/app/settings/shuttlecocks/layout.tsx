import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function ShuttlecocksLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PermissionGuard I="update" a="Shuttlecock">
        {children}
      </PermissionGuard>
    </>
  );
}
