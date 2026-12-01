import type { TGroup } from '@/types/group.type';
import type { Gender, TMember } from '@/types/player.type';
import type { TSession } from '@/types/session.type';
import { parseIsoDate } from '@/utils/date.util';
import { countPlayers, sessionGroupKey, UNKNOWN_GROUP } from '@/utils/session.util';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { buildMonthGrid } from './calendar.util';
import { groupColor, type TGroupColor } from './color.util';

// Các hàm thuần tính số liệu cho màn hình Thống kê từ các buổi chơi của 1 tháng.

/**
 * 1 nhóm có buổi chơi trong tháng.
 * `key` = `sessionGroupKey` (id nhóm, hoặc `deleted:<tên>` với nhóm đã bị xóa).
 * `members` = thành viên hiện tại; `null` với nhóm đã bị xóa (không còn danh sách thành viên).
 */
export type TStatisticsGroup = { key: string; name: string; color: TGroupColor; members: TMember[] | null };

/** Số liệu tổng của các buổi chơi. */
export type TStatisticsSummary = {
  sessionCount: number;
  /** Tổng số người của các buổi, tính cả khách vãng lai. */
  participantCount: number;
  totalCost: number;
  shuttlesUsed: number;
};

/** 1 ô lịch; `null` là ô trống trước ngày 1 / sau ngày cuối tháng. */
export type TStatisticsCalendarDay = { isoDate: string; day: number; colors: TGroupColor[] } | null;

/** 1 buổi chơi trong danh sách dưới lịch. */
export type TStatisticsSessionRow = {
  id: string;
  isoDate: string;
  /** VD: 'Thứ Năm, 29/10'. */
  dateLabel: string;
  groupName: string;
  color: TGroupColor;
  courtName: string;
  playerCount: number;
  femaleCount: number;
  shuttlesUsed: number;
  totalCost: number;
};

/** 1 người trong bảng xếp hạng: số buổi có mặt trong tháng. */
export type TRankedMember = { player_id: string; name: string; gender: Gender; count: number };

/**
 * 1 mức chuyên cần: những người cùng số buổi có mặt. `rank` = hạng liền mạch theo số buổi (1 = đi nhiều nhất);
 * mức 0 buổi vẫn có hạng nhưng không được tính là huy chương.
 */
export type TAttendanceTier = { rank: number; count: number; members: TRankedMember[] };

/** Thành viên năng nổ của 1 nhóm trong tháng, chia theo mức chuyên cần. */
export type TLeaderboard = {
  groupKey: string;
  groupName: string;
  color: TGroupColor;
  /** Số buổi của nhóm trong tháng. */
  sessionCount: number;
  /** Mọi người chia theo số buổi có mặt, nhiều nhất trước (kể cả mức 0 buổi). */
  tiers: TAttendanceTier[];
};

/**
 * Các nhóm có buổi chơi trong tháng: theo thứ tự danh sách nhóm, nhóm đã bị xóa đứng cuối.
 * Màu gán theo vị trí trong danh sách này để các nhóm trong tháng luôn khác màu nhau.
 */
export function buildStatisticsGroups(sessions: TSession[], groups: TGroup[]): TStatisticsGroup[] {
  const keys = new Set(sessions.map(sessionGroupKey));
  const known = groups.filter((g) => keys.has(g.id)).map((g) => ({ key: g.id, name: g.name, members: g.members }));
  const deleted = [...keys]
    .filter((key) => !groups.some((g) => g.id === key))
    .map((key) => ({
      key,
      name: sessions.find((s) => sessionGroupKey(s) === key)?.group_name || UNKNOWN_GROUP,
      members: null,
    }));
  return [...known, ...deleted].map((g, i) => ({ ...g, color: groupColor(i) }));
}

export function summarizeSessions(sessions: TSession[]): TStatisticsSummary {
  return {
    sessionCount: sessions.length,
    participantCount: sessions.reduce((sum, s) => sum + s.session_players.length, 0),
    totalCost: sessions.reduce((sum, s) => sum + s.total_cost, 0),
    shuttlesUsed: sessions.reduce((sum, s) => sum + s.shuttles_used, 0),
  };
}

/** Lưới lịch của tháng: mỗi ngày có màu các nhóm chơi hôm đó (không trùng lặp). */
export function buildCalendar(
  monthDate: Date,
  sessions: TSession[],
  colorOf: (groupKey: string) => TGroupColor,
): TStatisticsCalendarDay[] {
  return buildMonthGrid(monthDate).map((cell) => {
    if (!cell) return null;
    const keys = [...new Set(sessions.filter((s) => s.iso_date === cell.isoDate).map(sessionGroupKey))];
    return { ...cell, colors: keys.map(colorOf) };
  });
}

/** Danh sách buổi chơi để hiển thị, mới nhất trước. */
export function buildSessionRows(
  sessions: TSession[],
  groupOf: (groupKey: string) => TStatisticsGroup | undefined,
): TStatisticsSessionRow[] {
  return sessions
    .toSorted((a, b) => b.iso_date.localeCompare(a.iso_date) || b.created_at.localeCompare(a.created_at))
    .map((s) => {
      const group = groupOf(sessionGroupKey(s));
      const date = parseIsoDate(s.iso_date);
      const { totalCount, femaleCount } = countPlayers(s.session_players);
      return {
        id: s.id,
        isoDate: s.iso_date,
        dateLabel: date ? format(date, 'EEEE, dd/MM', { locale: vi }) : s.iso_date,
        groupName: group?.name ?? (s.group_name || UNKNOWN_GROUP),
        color: group?.color ?? groupColor(0),
        courtName: s.court_name || 'Chưa rõ sân',
        playerCount: totalCount,
        femaleCount,
        shuttlesUsed: s.shuttles_used,
        totalCost: s.total_cost,
      };
    });
}

/**
 * Thành viên năng nổ của 1 nhóm theo số buổi có mặt trong tháng. Chỉ tính thành viên cố định (`type = 'REGULAR'`).
 * - Danh sách người = thành viên hiện tại của nhóm (kể cả người chưa có mặt buổi nào)
 *   + người đã rời nhóm nhưng có chơi trong tháng (tên / giới tính lấy từ buổi gần nhất).
 * - Nhóm đã bị xóa (`members = null`): chỉ những người có mặt.
 * - Hạng liền mạch theo số buổi: bằng số buổi thì cùng hạng, hạng kế tiếp là mức số buổi kế tiếp
 *   (VD: 6, 5, 5, 4 buổi → hạng 1, 2, 2, 3). Mỗi hạng là 1 mức chuyên cần; 3 mức đầu (≥ 1 buổi) đeo huy chương.
 */
export function buildLeaderboard(group: TStatisticsGroup, groupSessions: TSession[]): TLeaderboard {
  const people = new Map<string, TRankedMember>();
  for (const m of group.members ?? []) {
    people.set(m.id, { player_id: m.id, name: m.name, gender: m.gender, count: 0 });
  }
  // Mới nhất trước, để người đã rời nhóm lấy tên / giới tính ở buổi gần nhất.
  const newestFirst = groupSessions.toSorted((a, b) => b.iso_date.localeCompare(a.iso_date));
  for (const session of newestFirst) {
    // 1 người chỉ tính 1 lần mỗi buổi.
    const regulars = new Map(session.session_players.filter((p) => p.type === 'REGULAR').map((p) => [p.player_id, p]));
    for (const [playerId, p] of regulars) {
      const person = people.get(playerId) ?? { player_id: playerId, name: p.name, gender: p.gender, count: 0 };
      person.count++;
      people.set(playerId, person);
    }
  }

  const ranked = [...people.values()].toSorted((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'));
  const levels = [...new Set(ranked.map((m) => m.count))];

  const tiers: TAttendanceTier[] = levels.map((count, i) => ({
    rank: i + 1,
    count,
    members: ranked.filter((m) => m.count === count),
  }));

  return {
    groupKey: group.key,
    groupName: group.name,
    color: group.color,
    sessionCount: groupSessions.length,
    tiers,
  };
}

/** Ghép tên thành câu tiếng Việt: 'A', 'A và B', 'A, B và C'. */
export function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} và ${names.at(-1)}`;
}

/** 1 chữ số thập phân kiểu Việt Nam, VD: 5,2. */
export function formatAverage(value: number): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

/** Trung bình theo `count` (trả `0` khi `count <= 0`). */
export function average(value: number, count: number): number {
  return count > 0 ? value / count : 0;
}
