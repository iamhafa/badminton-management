import { find, isEmpty } from 'lodash';

import type { TSession, TSessionPlayer } from '@/types/session.type';

/**
 * Người đã thanh toán trước (tiền sân và tiền cầu) của 1 buổi để hiển thị ở Lịch sử.
 * Trả `null` khi buổi chưa ghi nhận (`prepayer_id` rỗng) hoặc trỏ tới người không có trong `session_players`
 * (dữ liệu hỏng, coi như chưa ghi nhận).
 */
export function prepayerOf(session: TSession): TSessionPlayer | null {
  const { prepayer_id } = session;
  if (isEmpty(prepayer_id)) return null;
  return find(session.session_players, (p) => p.player_id === prepayer_id) ?? null;
}
