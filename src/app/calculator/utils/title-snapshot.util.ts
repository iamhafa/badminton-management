import type { TMemberTitle } from '@/types/member-title.type';
import type { TParticipant } from '@/types/player.type';

/** Snapshot huy hiệu của người chơi lấy từ Chức danh tại thời điểm lưu; không có chức danh thì cả ba trường là `null`. */
export function titleSnapshot(title: TMemberTitle | undefined): Pick<TParticipant, 'role' | 'role_color' | 'role_icon'> {
  return {
    role: title?.name ?? null,
    role_color: title?.color ?? null,
    role_icon: title?.icon ?? null,
  };
}
