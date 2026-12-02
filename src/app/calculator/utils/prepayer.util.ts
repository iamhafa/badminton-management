import { isNull, isUndefined } from 'lodash';

import type { TMember, TParticipant } from '@/types/player.type';
import type { TMemberTitle } from '@/types/member-title.type';

const LEADER_ROLE_NAME = 'Trưởng nhóm';

/**
 * Người được chọn sẵn (Default_Payer): Trưởng nhóm > người có vai trò đầu tiên > người chơi đầu tiên.
 * Danh sách rỗng thì trả `null`. Chỉ dùng cho người mua nước (Water_Payer).
 */
export function defaultPayerId(participants: TParticipant[]): string | null {
  return (
    (participants.find((p) => p.role === 'Trưởng nhóm') ?? participants.find((p) => !isNull(p.role)) ?? participants[0])?.id ??
    null
  );
}

/** Giữ lựa chọn hiện tại nếu người đó còn trong danh sách, ngược lại rơi về Default_Payer. Chỉ dùng cho Water_Payer. */
export function resolvePayerId(current: string | null, participants: TParticipant[]): string | null {
  if (!isNull(current) && participants.some((p) => p.id === current)) return current;
  return defaultPayerId(participants);
}

/** Kết quả giải quyết Prepayer ở Calculator. */
export type TPrepayerResolution = {
  /** Thành viên Roster đang hiển thị là Prepayer (chọn thủ công hoặc Default_Prepayer); `null` khi không có ai. */
  candidateId: string | null;
  /** `true` khi `candidateId` là Default_Prepayer (không có lựa chọn thủ công hợp lệ). */
  isDefault: boolean;
  /** `true` khi `candidateId` đang có trong danh sách Participant. */
  isParticipating: boolean;
  /** `true` khi có ít nhất một thành viên Roster đang Participating. */
  hasEligibleMember: boolean;
};

/** Default_Prepayer: thành viên đầu tiên trong Roster có vai trò tên "Trưởng nhóm"; không có thì `null`. */
export function leaderIdOf(roster: TMember[], titlesById: Map<string, TMemberTitle>): string | null {
  const leader = roster.find((m) => !isNull(m.title_id) && titlesById.get(m.title_id)?.name === LEADER_ROLE_NAME);
  return isUndefined(leader) ? null : leader.id;
}

/**
 * Giữ lựa chọn thủ công nếu đó là thành viên Roster đang chơi; ngược lại dùng Default_Prepayer.
 * Không rơi về người khác. Khách vãng lai không bao giờ là candidate.
 */
export function resolvePrepayer(
  current: string | null,
  roster: TMember[],
  titlesById: Map<string, TMemberTitle>,
  participants: TParticipant[],
): TPrepayerResolution {
  const isIn = (id: string) => participants.some((p) => p.id === id);
  const hasEligibleMember = roster.some((m) => isIn(m.id));
  if (!isNull(current) && roster.some((m) => m.id === current) && isIn(current)) {
    return { candidateId: current, isDefault: false, isParticipating: true, hasEligibleMember };
  }
  const leaderId = leaderIdOf(roster, titlesById);
  return {
    candidateId: leaderId,
    isDefault: true,
    isParticipating: !isNull(leaderId) && isIn(leaderId),
    hasEligibleMember,
  };
}

/** `prepayer_id` gửi đi khi lưu: id của candidate khi đang chơi, ngược lại `null`. */
export function effectivePrepayerId(resolution: TPrepayerResolution): string | null {
  return resolution.isParticipating ? resolution.candidateId : null;
}

/**
 * Prepayer có chặn lưu không: chỉ khi có candidate không Participating
 * và còn ít nhất một thành viên Roster Participating để chọn thay.
 */
export function isPrepayerBlockingSave(resolution: TPrepayerResolution): boolean {
  return !isNull(resolution.candidateId) && !resolution.isParticipating && resolution.hasEligibleMember;
}
