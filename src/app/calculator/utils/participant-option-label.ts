import type { TParticipant } from '@/types/player.type';
import { isEmpty } from 'lodash';

/**
 * Nhãn của 1 người chơi trong ô chọn (Người mua nước, Người đã thanh toán trước).
 * `name (role)` nếu có vai trò, `name (Vãng lai)` nếu là khách vãng lai, ngược lại chỉ `name`.
 */
export function participantOptionLabel(participant: Pick<TParticipant, 'name' | 'role' | 'type'>): string {
  if (!isEmpty(participant.role)) return `${participant.name} (${participant.role})`;
  if (participant.type === 'GUEST') return `${participant.name} (Vãng lai)`;
  return participant.name;
}
