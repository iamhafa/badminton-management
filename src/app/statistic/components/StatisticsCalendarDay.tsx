import { cn } from 'cn';
import type { TGroupColor } from '../utils/color.util';

interface StatisticsCalendarDayProps {
  day: number;
  /** Màu các nhóm chơi trong ngày. Rỗng = ngày không có buổi chơi. */
  colors: TGroupColor[];
  selected: boolean;
  onSelect: () => void;
}

/** 1 ngày trên lịch tháng. Ngày có buổi chơi bấm được để lọc danh sách buổi bên dưới. */
export default function StatisticsCalendarDay({ day, colors, selected, onSelect }: StatisticsCalendarDayProps) {
  if (colors.length === 0) {
    return <span className="flex h-11 items-center justify-center text-sm text-gray-500 tabular-nums">{day}</span>;
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`Ngày ${day}, ${colors.length} buổi chơi`}
      className={cn(
        'flex h-11 flex-col items-center justify-center gap-1 rounded-full text-sm font-semibold tabular-nums transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a6c44]',
        selected ? 'bg-[#0a6c44] text-white' : 'text-gray-900 hover:bg-emerald-50',
      )}
    >
      <span className="leading-none">{day}</span>
      <span className="flex h-1.5 gap-0.5">
        {colors.map((color) => (
          <span key={color.dot} className={cn('size-1.5 rounded-full', selected ? 'bg-white' : color.dot)} />
        ))}
      </span>
    </button>
  );
}
