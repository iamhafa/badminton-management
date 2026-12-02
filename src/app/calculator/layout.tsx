import { PermissionGuard } from '@/auth';
import type { ReactNode } from 'react';

export default function CalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <PermissionGuard permission="session:write" scope="anyGroup">
      {children}
    </PermissionGuard>
  );
}
