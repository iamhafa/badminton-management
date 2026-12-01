import { GenderTag } from '@/components/common/RoleBadge';
import { cn } from 'cn';
import type { TAttendanceTier } from '../utils/stats.util';
import StatisticsMedal from './StatisticsMedal';

/** Nền / viền theo hạng của mức: vàng, bạc, đồng cho 3 mức đầu; còn lại xám. */
const RANK_STYLES: Record<number, string> = {
  1: 'border-amber-200 bg-amber-50',
  2: 'border-slate-200 bg-slate-50',
  3: 'border-orange-200 bg-orange-50',
};

interface StatisticsAttendanceTierProps {
  tier: TAttendanceTier;
  /** Số buổi của nhóm trong tháng. */
  total: number;
}

/**
 * 1 mức chuyên cần: tiêu đề "Đi đủ 2/2 buổi" / "Đi 1/2 buổi" / "Chưa đi buổi nào" và tên mọi người ở mức đó.
 * 3 mức đầu (có đi ít nhất 1 buổi) đeo huy chương vàng / bạc / đồng.
 */
export default function StatisticsAttendanceTier({ tier, total }: StatisticsAttendanceTierProps) {
  const absent: boolean = tier.count === 0;
  const medal = !absent && tier.rank <= 3 ? (tier.rank as 1 | 2 | 3) : null;
  const title: string = absent
    ? 'Chưa tham gia buổi nào'
    : tier.count === total
      ? `Tham gia đủ ${tier.count}/${total} buổi`
      : `Tham gia ${tier.count}/${total} buổi`;

  return (
    <li
      className={cn(
        'flex flex-col gap-2 rounded-xl border p-3',
        medal ? RANK_STYLES[medal] : absent ? 'border-dashed border-gray-200' : 'border-gray-100 bg-gray-50',
      )}
    >
      <div className="flex items-center gap-2">
        {medal ? (
          <StatisticsMedal place={medal} className="h-8 w-7 shrink-0" />
        ) : (
          <span className="flex size-7 shrink-0 items-center justify-center text-sm font-bold text-gray-500 tabular-nums">
            {absent ? '–' : tier.rank}
          </span>
        )}
        <h5 className={cn('flex-1 text-sm font-bold', absent ? 'text-gray-500' : 'text-gray-900')}>{title}</h5>
        <span className="shrink-0 text-xs text-gray-500">{tier.members.length} người</span>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {tier.members.map((m) => (
          <li
            key={m.player_id}
            className={cn(
              'flex max-w-full min-w-0 items-center gap-1 rounded-lg border bg-white py-0.5 pr-1 pl-2 text-sm',
              absent ? 'border-gray-100 text-gray-500' : 'border-gray-200 font-medium text-gray-900',
            )}
          >
            <span className="truncate">{m.name}</span>
            <GenderTag gender={m.gender} />
          </li>
        ))}
      </ul>
    </li>
  );
}
