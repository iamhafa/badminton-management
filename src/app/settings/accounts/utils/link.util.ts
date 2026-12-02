import type { TMember } from '@/types/player.type';

type TLinkableMember = Pick<TMember, 'group_id' | 'profile_id'>;

/**
 * `true` khi đã có một thành viên của đúng nhóm `groupId` liên kết với tài khoản `profileId`
 * (khớp chỉ mục duy nhất `members_one_profile_per_group_idx`).
 */
export function hasDuplicateLink(members: readonly TLinkableMember[], groupId: string, profileId: string): boolean {
  return members.some((m) => m.group_id === groupId && m.profile_id === profileId);
}

/** Thành viên của nhóm `groupId` chưa liên kết với tài khoản nào. */
export function filterUnlinkedMembers<T extends TLinkableMember>(members: readonly T[], groupId: string): T[] {
  return members.filter((m) => m.group_id === groupId && m.profile_id === null);
}
