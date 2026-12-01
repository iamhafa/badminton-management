import type { TGroup } from '@/types/group.type';
import type { TSession } from '@/types/session.type';
import { sessionGroupKey, UNKNOWN_GROUP } from '@/utils/session.util';
// Các hàm thuần cho bộ lọc theo nhóm của màn hình lịch sử.
/** Giá trị bộ lọc "Tất cả nhóm". */
export const ALL_GROUPS = '__all__';

export type TGroupFilterOption = {
  /** Khóa lọc: id nhóm, hoặc `deleted:<tên nhóm>` cho buổi chơi của nhóm đã bị xóa. */
  id: string;
  name: string;
  /** Số buổi chơi của nhóm này. */
  count: number;
};
/**
 * Các lựa chọn lọc: chỉ gồm các nhóm có buổi chơi đã lưu, theo thứ tự nhóm.
 * Nhóm không còn trong danh sách (VD: đã xóa) đứng cuối, lấy tên lưu trong buổi chơi.
 */
export function buildGroupFilterOptions(sessions: TSession[], groups: TGroup[]): TGroupFilterOption[] {
  const counts = new Map<string, number>();
  const names = new Map<string, string>();
  for (const s of sessions) {
    const key = sessionGroupKey(s);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!names.has(key)) names.set(key, s.group_name || UNKNOWN_GROUP);
  }
  const known = groups.filter((g) => counts.has(g.id)).map((g) => ({ id: g.id, name: g.name, count: counts.get(g.id)! }));
  const unknown = [...counts.keys()]
    .filter((key) => !groups.some((g) => g.id === key))
    .map((key) => ({ id: key, name: names.get(key)!, count: counts.get(key)! }));
  return [...known, ...unknown];
}
/** Các buổi chơi khớp khóa lọc `groupKey` (`ALL_GROUPS` = mọi nhóm). */
export function filterSessionsByGroup(sessions: TSession[], groupKey: string): TSession[] {
  return groupKey === ALL_GROUPS ? sessions : sessions.filter((s) => sessionGroupKey(s) === groupKey);
}

// Dùng chung với màn hình Thống kê nên nằm trong `src/utils/session.ts`; export lại để code trang Lịch sử không đổi.
export { sessionGroupKey, sessionGroupName } from '@/utils/session.util';
