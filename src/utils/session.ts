import type { TGroup } from '@/types/group.type';
import type { Gender } from '@/types/player.type';
import type { TSession } from '@/types/session.type';

/**
 * Đếm người chơi theo giới tính. Database không lưu sẵn các con số này (đếm được từ `session_players`),
 * nên màn hình tính tiền và lịch sử dùng chung hàm này.
 */
export function countPlayers(players: ReadonlyArray<{ gender: Gender }>): {
  totalCount: number;
  maleCount: number;
  femaleCount: number;
} {
  const femaleCount = players.filter((p) => p.gender === 'FEMALE').length;

  return {
    totalCount: players.length,
    maleCount: players.length - femaleCount,
    femaleCount,
  };
}

/** Tổng tiền thực thu sau làm tròn (có thể lệch vài nghìn so với tổng chi phí). */
export function sumRoundedPayable(players: ReadonlyArray<{ rounded_payable: number }>): number {
  return players.reduce((sum, p) => sum + p.rounded_payable, 0);
}

/** Tên hiện khi buổi chơi không có tên nhóm. */
export const UNKNOWN_GROUP = 'Không rõ nhóm';
/** Tiền tố khóa lọc của buổi chơi thuộc nhóm đã bị xóa (`group_id = null`). */
const DELETED_GROUP_PREFIX = 'deleted:';
/**
 * Khóa lọc của 1 buổi chơi. Nhóm bị xóa thì database đặt `group_id = null` cho mọi buổi của nhóm đó,
 * nên các buổi này được tách theo tên nhóm đã lưu (`group_name`) để không bị gộp chung.
 */
export function sessionGroupKey(session: TSession): string {
  return session.group_id ?? `${DELETED_GROUP_PREFIX}${session.group_name}`;
}
/** Tên nhóm lưu trong buổi chơi; nếu thiếu thì lấy tên hiện tại của nhóm. */
export function sessionGroupName(session: TSession, groups: TGroup[]): string {
  return session.group_name || groups.find((g) => g.id === session.group_id)?.name || UNKNOWN_GROUP;
}
