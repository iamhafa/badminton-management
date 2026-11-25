'use client';

import { useQueryGroups } from '@/hooks/use-query-group';
import { useQueryMonthSessions } from '@/hooks/use-query-session';
import { type ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TSession } from '@/types/session.type';
import { errorMessage } from '@/utils/error';
import { sessionGroupKey } from '@/utils/session';
import { addMonths, format, isBefore, parse, startOfMonth } from 'date-fns';
import { useMemo, useState } from 'react';
import { groupColor, type TGroupColor } from '../utils/color';
import {
  buildCalendar,
  buildLeaderboard,
  buildSessionRows,
  buildStatisticsGroups,
  summarizeSessions,
  type TLeaderboard,
} from '../utils/stats';

/** Giá trị bộ lọc "Tất cả nhóm". */
export const ALL_GROUPS = '__all__';

/** Số buổi hiện sẵn dưới lịch khi xem cả tháng; còn lại bấm "Xem thêm". */
const SESSION_PREVIEW = 4;

const EMPTY_SESSIONS: TSession[] = [];

export type TStatisticsGroupOption = { id: string; name: string; color: TGroupColor | null; count: number };

function monthKey(date: Date): string {
  return format(date, 'yyyy-MM');
}

/** State và số liệu của màn hình Thống kê. `page.tsx` chỉ lo hiển thị; phép tính nằm trong `utils/stats.ts`. */
export function useStatisticsPage() {
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');

  // Mặc định xem tháng hiện tại.
  const [month, setMonth] = useState<string>(() => monthKey(new Date()));
  const [groupFilter, setGroupFilter] = useState<string>(ALL_GROUPS);
  /** Ngày đang lọc danh sách buổi; `null` = cả tháng. */
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showAllSessions, setShowAllSessions] = useState(false);

  const {
    data: monthData,
    isPending: sessionsPending,
    isPlaceholderData,
    error: sessionsError,
    refetch: refetchSessions,
  } = useQueryMonthSessions(month);
  const { data: groups, isFetching: groupsFetching, error: groupsError, refetch: refetchGroups } = useQueryGroups();
  const monthSessions: TSession[] = monthData ?? EMPTY_SESSIONS;

  const monthDate: Date = useMemo(() => parse(month, 'yyyy-MM', new Date()), [month]);
  const canGoNext: boolean = isBefore(monthDate, startOfMonth(new Date()));

  function changeMonth(delta: number): void {
    setMonth(monthKey(addMonths(monthDate, delta)));
    setSelectedDate(null);
    setShowAllSessions(false);
  }

  function changeGroup(groupKey: string): void {
    setGroupFilter(groupKey);
    setSelectedDate(null);
    setShowAllSessions(false);
  }

  const statsGroups = useMemo(() => buildStatisticsGroups(monthSessions, groups), [monthSessions, groups]);
  // Nhóm đang lọc không có buổi trong tháng đang xem (VD: vừa chuyển tháng) thì xem tất cả nhóm.
  const activeFilter: string = statsGroups.some((g) => g.key === groupFilter) ? groupFilter : ALL_GROUPS;

  const sessions = useMemo(
    () => (activeFilter === ALL_GROUPS ? monthSessions : monthSessions.filter((s) => sessionGroupKey(s) === activeFilter)),
    [monthSessions, activeFilter],
  );

  const groupOptions: TStatisticsGroupOption[] = [
    { id: ALL_GROUPS, name: 'Tất cả nhóm', color: null, count: monthSessions.length },
    ...statsGroups.map((g) => ({
      id: g.key,
      name: g.name,
      color: g.color,
      count: monthSessions.filter((s) => sessionGroupKey(s) === g.key).length,
    })),
  ];

  const groupOf = (key: string) => statsGroups.find((g) => g.key === key);
  const colorOf = (key: string): TGroupColor => groupOf(key)?.color ?? groupColor(0);

  const figures = useMemo(() => summarizeSessions(sessions), [sessions]);
  const calendar = buildCalendar(monthDate, sessions, colorOf);
  const sessionRows = buildSessionRows(sessions, groupOf).filter((row) => !selectedDate || row.isoDate === selectedDate);
  // Chọn 1 ngày thì hiện đủ buổi của ngày đó; xem cả tháng thì chỉ hiện vài buổi gần nhất.
  const visibleSessionRows = selectedDate || showAllSessions ? sessionRows : sessionRows.slice(0, SESSION_PREVIEW);

  const leaderboards: TLeaderboard[] = statsGroups
    .filter((g) => activeFilter === ALL_GROUPS || g.key === activeFilter)
    .map((g) =>
      buildLeaderboard(
        g,
        monthSessions.filter((s) => sessionGroupKey(s) === g.key),
      ),
    );

  const loadError = sessionsError ?? groupsError;

  function refresh(): void {
    void refetchSessions();
    void refetchGroups();
  }

  return {
    cloudOnline,
    /** Lần tải đầu của tháng (chưa có dữ liệu nào để hiện). */
    loading: sessionsPending || (groupsFetching && groups.length === 0),
    /** Đang tải tháng mới, tạm hiện dữ liệu tháng trước đó. */
    switchingMonth: isPlaceholderData,
    error: loadError ? `Không tải được thống kê: ${errorMessage(loadError)}` : null,
    refresh,
    monthTitle: `Tháng ${format(monthDate, 'M')}`,
    yearLabel: format(monthDate, 'yyyy'),
    canGoNext,
    goPrevMonth: () => changeMonth(-1),
    goNextMonth: () => changeMonth(1),
    groupOptions,
    groupFilter: activeFilter,
    changeGroup,
    figures,
    calendar,
    selectedDate,
    toggleDate: (isoDate: string) => setSelectedDate((prev) => (prev === isoDate ? null : isoDate)),
    showWholeMonth: () => setSelectedDate(null),
    sessionRows: visibleSessionRows,
    hiddenSessionCount: sessionRows.length - visibleSessionRows.length,
    showAllSessions: () => setShowAllSessions(true),
    leaderboards,
  };
}
