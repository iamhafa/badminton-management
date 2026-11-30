import { Suspense, type ReactNode } from 'react';
import StatisticsSkeleton from './components/StatisticsSkeleton';

/** Bọc Suspense ở layout để `useSearchParams()` trong trang Thống kê không cần wrapper trong `page.tsx`. */
export default function StatisticLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <section className="mx-auto flex w-full max-w-5xl flex-col gap-3">
          <StatisticsSkeleton />
        </section>
      }
    >
      {children}
    </Suspense>
  );
}
