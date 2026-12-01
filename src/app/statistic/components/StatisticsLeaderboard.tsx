import { cn } from 'cn';
import { Trophy } from 'lucide-react';
import { joinNames, type TLeaderboard } from '../utils/stats.util';
import StatisticsAttendanceTier from './StatisticsAttendanceTier';

/**
 * Thành viên năng nổ của 1 nhóm trong tháng: tiêu đề, câu nêu tên người dẫn đầu,
 * rồi các mức chuyên cần (cùng số buổi thì cùng mức, đi nhiều nhất đứng đầu, người chưa đi buổi nào xếp cuối).
 */
export default function StatisticsLeaderboard({ board }: { board: TLeaderboard }) {
  // Mức đầu tiên có người đi ít nhất 1 buổi là những người dẫn đầu tháng.
  const top = board.tiers[0]?.count ? board.tiers[0] : null;
  const topNames = top ? joinNames(top.members.map((m) => m.name)) : '';

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm sm:p-5">
      <header className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="flex items-center gap-2 text-base font-bold text-gray-900">
            <Trophy className="size-4 shrink-0 text-amber-500" />
            Thành viên năng nổ
          </h3>
          <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs text-gray-500">
            <span className={cn('size-2 rounded-full', board.color.dot)} />
            {board.groupName}
          </span>
        </div>
        <p className="text-xs text-gray-500">
          Xếp theo số buổi có mặt trong {board.sessionCount} buổi của tháng. Khách vãng lai không tính.
        </p>
        {top && (
          <p className="mt-1 text-sm text-gray-700">
            {top.count === board.sessionCount ? (
              <>
                <strong className="font-semibold text-gray-900">{topNames}</strong> đi đủ cả {board.sessionCount} buổi trong
                tháng.
              </>
            ) : (
              <>
                <strong className="font-semibold text-gray-900">{topNames}</strong> đi nhiều nhất, {top.count}/
                {board.sessionCount} buổi.
              </>
            )}
          </p>
        )}
      </header>

      {board.tiers.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">Nhóm chưa có thành viên nào.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {board.tiers.map((tier) => (
            <StatisticsAttendanceTier key={tier.count} tier={tier} total={board.sessionCount} />
          ))}
        </ol>
      )}
    </article>
  );
}
