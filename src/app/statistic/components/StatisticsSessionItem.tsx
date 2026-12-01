import { formatVND } from '@/utils/format.util';
import { cn } from 'cn';
import type { TStatisticsSessionRow } from '../utils/stats.util';

/** 1 buổi chơi trong danh sách dưới lịch: ngày, nhóm, sân và chi phí. */
export default function StatisticsSessionItem({ session }: { session: TStatisticsSessionRow }) {
  return (
    <li className={cn('flex items-start justify-between gap-3 border-l-[3px] py-1 pl-3', session.color.bar)}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900 first-letter:uppercase">{session.dateLabel}</p>
        <p className="truncate text-xs text-gray-600">
          {session.groupName}, {session.courtName}
        </p>
        <p className="text-xs text-gray-500">
          {session.playerCount} người ({session.femaleCount} nữ), {session.shuttlesUsed} quả cầu
        </p>
      </div>
      <span className="shrink-0 pt-0.5 text-sm font-semibold text-gray-900 tabular-nums">{formatVND(session.totalCost)}</span>
    </li>
  );
}
