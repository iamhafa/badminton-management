import type { LucideIcon } from 'lucide-react';

interface StatisticsStatTileProps {
  label: string;
  value: string;
  /** Dòng phụ dưới con số, VD: trung bình mỗi buổi. */
  hint?: string;
  icon: LucideIcon;
}

/** 1 ô số liệu tổng của tháng (số buổi, tổng chi phí...), cùng kiểu khung với các trang khác. */
export default function StatisticsStatTile({ label, value, hint, icon: Icon }: StatisticsStatTileProps) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-gray-500 uppercase">
        <Icon className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="mt-1 truncate text-lg font-bold text-gray-900">{value}</span>
      {hint && <span className="truncate text-[11px] text-gray-500">{hint}</span>}
    </div>
  );
}
