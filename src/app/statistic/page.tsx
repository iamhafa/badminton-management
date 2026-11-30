'use client';

import ReloadButton from '@/components/common/ReloadButton';
import { Button } from '@/components/ui/button';
import { formatVND } from '@/utils/format';
import { cn } from 'cn';
import { CalendarDays, ChevronLeft, ChevronRight, Feather, UsersRound, Wallet } from 'lucide-react';
import StatisticsAttendanceChart from './components/StatisticsAttendanceChart';
import StatisticsCalendarDay from './components/StatisticsCalendarDay';
import StatisticsEmptyMonth from './components/StatisticsEmptyMonth';
import StatisticsLeaderboard from './components/StatisticsLeaderboard';
import StatisticsSessionItem from './components/StatisticsSessionItem';
import StatisticsSkeleton from './components/StatisticsSkeleton';
import StatisticsStatTile from './components/StatisticsStatTile';
import { useStatisticPage } from './hook/use-statistic-page';
import { WEEKDAY_HEADERS } from './utils/calendar';
import { TLeaderboard } from './utils/stats';

/** 1 chữ số thập phân kiểu Việt Nam, VD: 5,2. */
function formatAverage(value: number): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export default function StatisticsPage() {
  const {
    cloudOnline,
    loading,
    switchingMonth,
    error,
    refresh,
    monthTitle,
    yearLabel,
    canGoNext,
    goPrevMonth,
    goNextMonth,
    groupOptions,
    groupFilter,
    changeGroup,
    figures,
    calendar,
    selectedDate,
    toggleDate,
    showWholeMonth,
    sessionRows,
    hiddenSessionCount,
    showAllSessions,
    leaderboards,
  } = useStatisticPage();

  const average = (value: number): number => (figures.sessionCount ? value / figures.sessionCount : 0);

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-3">
      {/* Tiêu đề + chọn tháng */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">
            Thống kê {monthTitle.toLowerCase()}/{yearLabel}
          </h2>
          <div className="flex items-center rounded-md border border-gray-200 bg-white shadow-2xs">
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={goPrevMonth}
              aria-label="Tháng trước"
              className="size-10 text-gray-600 hover:text-gray-900 sm:size-7"
            >
              <ChevronLeft className="size-4 sm:size-3.5" aria-hidden />
            </Button>
            <div className="h-4 w-px bg-gray-200 sm:h-3" />
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={goNextMonth}
              disabled={!canGoNext}
              aria-label="Tháng sau"
              className="size-10 text-gray-600 hover:text-gray-900 sm:size-7"
            >
              <ChevronRight className="size-4 sm:size-3.5" aria-hidden />
            </Button>
          </div>
        </div>
        <ReloadButton onClick={refresh} loading={loading || switchingMonth} disabled={!cloudOnline} />
      </div>

      {/* Lọc theo nhóm, cùng kiểu với trang Lịch sử */}
      <fieldset className="flex min-w-0 flex-wrap gap-1.5">
        <legend className="sr-only">Lọc theo nhóm</legend>
        {groupOptions.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => changeGroup(opt.id)}
            aria-pressed={groupFilter === opt.id}
            className={cn(
              'flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a6c44] sm:min-h-0 sm:py-1',
              groupFilter === opt.id
                ? 'border-[#0a6c44] bg-[#0a6c44] text-white'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50',
            )}
          >
            {opt.color && <span className={cn('size-2 rounded-full', opt.color.dot)} />}
            {opt.name} ({opt.count})
          </button>
        ))}
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <StatisticsSkeleton />
      ) : figures.sessionCount === 0 ? (
        <StatisticsEmptyMonth />
      ) : (
        // Đang tải tháng mới: giữ dữ liệu tháng trước đó và làm mờ đi.
        <div className={cn('flex flex-col gap-3 transition-opacity', switchingMonth && 'opacity-60')} aria-busy={switchingMonth}>
          {/* Số liệu tổng của tháng */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatisticsStatTile icon={CalendarDays} label="Số buổi" value={String(figures.sessionCount)} />
            <StatisticsStatTile
              icon={Wallet}
              label="Tổng chi phí"
              value={formatVND(figures.totalCost)}
              hint={`~${formatVND(average(figures.totalCost))} / buổi`}
            />
            <StatisticsStatTile
              icon={UsersRound}
              label="Lượt tham gia"
              value={String(figures.participantCount)}
              hint={`${formatAverage(average(figures.participantCount))} người / buổi`}
            />
            <StatisticsStatTile
              icon={Feather}
              label="Cầu đã dùng"
              value={`${figures.shuttlesUsed} quả`}
              hint={`${formatAverage(average(figures.shuttlesUsed))} quả / buổi`}
            />
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* Lịch và danh sách buổi chơi */}
            <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-3.5 shadow-sm sm:p-5">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Lịch chơi</h3>
                <p className="text-xs text-gray-500">Chạm vào ngày có chấm màu để xem buổi chơi của ngày đó.</p>
              </div>
              <div className="grid grid-cols-7 gap-y-1">
                {WEEKDAY_HEADERS.map((weekday) => (
                  <span
                    key={weekday.label}
                    className={cn('text-center text-[11px] font-bold', weekday.isSunday ? 'text-red-500' : 'text-gray-500')}
                  >
                    {weekday.label}
                  </span>
                ))}
                {calendar.map((cell, i) =>
                  cell ? (
                    <StatisticsCalendarDay
                      key={cell.isoDate}
                      day={cell.day}
                      colors={cell.colors}
                      selected={cell.isoDate === selectedDate}
                      onSelect={() => toggleDate(cell.isoDate)}
                    />
                  ) : (
                    <span key={`empty-${i}`} />
                  ),
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2 border-t border-gray-100 pt-3">
                <h3 className="text-xs font-bold tracking-wider text-gray-500 uppercase">
                  {selectedDate ? 'Buổi chơi trong ngày' : `${figures.sessionCount} buổi trong tháng`}
                </h3>
                {selectedDate && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={showWholeMonth}
                    className="-my-1.5 h-auto px-1 py-2 text-xs font-semibold text-[#059669]"
                  >
                    Xem cả tháng
                  </Button>
                )}
              </div>
              <ul className="flex flex-col gap-3">
                {sessionRows.map((session) => (
                  <StatisticsSessionItem key={session.id} session={session} />
                ))}
              </ul>
              {hiddenSessionCount > 0 && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={showAllSessions}
                  className="-my-1.5 h-auto self-start px-1 py-2 text-xs font-semibold text-[#059669]"
                >
                  Xem thêm {hiddenSessionCount} buổi
                </Button>
              )}
            </div>

            {/* Thành viên năng nổ & Phân bố chuyên cần theo từng nhóm */}
            <div className="flex min-w-0 flex-col gap-3">
              {leaderboards.map((board: TLeaderboard) => (
                <div key={board.groupKey} className="flex flex-col gap-3">
                  <StatisticsLeaderboard board={board} />
                  <StatisticsAttendanceChart board={board} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
