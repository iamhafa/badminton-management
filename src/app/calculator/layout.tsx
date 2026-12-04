import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function CalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <PermissionGuard I="create" a="Session">
      {children}
    </PermissionGuard>
  );
}
