'use client';
import { asAccount, asRole, useAppAbility, useAuth } from '@/auth';
import { toast } from '@/components/ui/toast';
import { useQueryGroups } from '@/hook/use-query-group';
import { useMutateLinkMember, useMutateUpdateProfileRole, useQueryMemberships, useQueryProfiles } from '@/hook/use-query-profile';
import { useQueryRoles } from '@/hook/use-query-role';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroup } from '@/types/group.type';
import type { TMembership } from '@/types/permission.type';
import type { TMember } from '@/types/player.type';
import type { TProfileWithRole } from '@/types/profile.type';
import type { TRole } from '@/types/role.type';
import { errorMessage } from '@/utils/error.util';
import { useMemo, useState } from 'react';
import { filterUnlinkedMembers, hasDuplicateLink } from '../utils/link.util';

/** State và thao tác của trang Tài khoản. `page.tsx` chỉ lo hiển thị. */
export function useAccountsPage() {
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { user } = useAuth();
  const ability = useAppAbility();
  /** Liên kết tài khoản với thành viên (`members.profile_id`): cần cả `group:admin` và `role:manage`. */
  const canLinkMembers: boolean = ability.can('update', 'Member', 'profile_id');
  const { data: profiles, isPending: loadingProfiles, error: profilesError } = useQueryProfiles();
  const { data: roles, isPending: loadingRoles } = useQueryRoles();
  const { data: groups, isPending: loadingGroups } = useQueryGroups();
  const { data: memberships, isPending: loadingMemberships } = useQueryMemberships();
  const { mutateAsync: updateRole } = useMutateUpdateProfileRole();
  const { mutateAsync: linkMember } = useMutateLinkMember();
  const loading: boolean = loadingProfiles || loadingRoles || loadingGroups || loadingMemberships;
  const loadErrorMessage = profilesError ? `Không tải được danh sách tài khoản: ${errorMessage(profilesError)}` : null;
  /** Mỗi lúc chỉ mở 1 form: id của tài khoản đang đổi vai trò, null = không mở form nào. */
  const [editingId, setEditingId] = useState<string | null>(null);
  /** Id của tài khoản đang mở form liên kết. Không mở cùng lúc với form đổi vai trò. */
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const disabled: boolean = !cloudOnline;

  /** Vai trò được phép gán: chỉ quản trị viên mới thấy và gán được vai trò Quản trị viên. */
  const assignableRoles: TRole[] = useMemo(() => roles.filter((r: TRole) => ability.can('assign', asRole(r))), [roles, ability]);

  function openEditing(id: string): void {
    setLinkingId(null);
    setEditingId(id);
  }
  function openLinking(id: string): void {
    setEditingId(null);
    setLinkingId(id);
  }
  function closeForm(): void {
    setEditingId(null);
    setLinkingId(null);
  }

  /**
   * Lý do không đổi được vai trò của tài khoản này, null nếu đổi được.
   * Lấy từ quy tắc `cannot(...).because(...)` của ability (khớp các chốt chặn ở database).
   */
  function lockReason(profile: TProfileWithRole): string | null {
    const account = asAccount(profile);
    if (ability.can('update', account, 'role_id')) return null;

    const forbiddingRule = ability.relevantRuleFor('update', account, 'role_id');
    return forbiddingRule?.reason ?? 'Bạn không có quyền đổi vai trò của tài khoản này.';
  }

  /** Mọi thành viên của mọi nhóm, dùng để kiểm tra trùng và liệt kê thành viên chưa liên kết. */
  const allMembers: TMember[] = useMemo(() => groups.flatMap((g: TGroup) => g.members), [groups]);

  /** Liên kết của từng tài khoản: profile_id -> danh sách liên kết. */
  const membershipsByProfile: Map<string, TMembership[]> = useMemo(() => {
    const map = new Map<string, TMembership[]>();
    for (const m of memberships) {
      const list = map.get(m.profile.id) ?? [];
      list.push(m);
      map.set(m.profile.id, list);
    }
    return map;
  }, [memberships]);

  /** Thành viên chưa liên kết của một nhóm. */
  function unlinkedMembersOf(groupId: string): TMember[] {
    return filterUnlinkedMembers(allMembers, groupId);
  }

  /** Trả về thông báo lỗi để hiện trong form, hoặc null nếu liên kết thành công. Cần `group:admin` và `role:manage`. */
  async function handleLink(profile: TProfileWithRole, groupId: string, memberId: string): Promise<string | null> {
    if (!canLinkMembers) return 'Chỉ người có quyền quản trị nhóm và phân quyền mới được liên kết tài khoản.';
    if (hasDuplicateLink(allMembers, groupId, profile.id)) {
      return 'Tài khoản này đã liên kết với một thành viên khác trong nhóm này.';
    }
    try {
      await linkMember({ memberId, profileId: profile.id });
      closeForm();
      toast.add({ type: 'success', title: `Đã liên kết ${profile.email}` });
      return null;
    } catch (err) {
      return `Liên kết thất bại: ${errorMessage(err)}`;
    }
  }

  /** Gỡ liên kết của một thành viên. Cần `group:admin` và `role:manage`. */
  async function handleUnlink(profile: TProfileWithRole, memberId: string): Promise<void> {
    if (!canLinkMembers) return;
    try {
      await linkMember({ memberId, profileId: null });
      toast.add({ type: 'success', title: `Đã gỡ liên kết của ${profile.email}` });
    } catch (err) {
      toast.add({ type: 'error', title: `Gỡ liên kết thất bại: ${errorMessage(err)}` });
    }
  }

  /** Trả về thông báo lỗi (database có thể từ chối) để hiện trong form, hoặc null nếu lưu thành công. */
  async function handleSaveRole(profile: TProfileWithRole, roleId: string | null): Promise<string | null> {
    try {
      await updateRole({ userId: profile.id, roleId });
      closeForm();
      toast.add({ type: 'success', title: `Đã đổi vai trò của ${profile.email}` });
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  return {
    profiles,
    assignableRoles,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    currentUserId: user?.id ?? null,
    editingId,
    openEditing,
    linkingId,
    openLinking,
    closeForm,
    lockReason,
    handleSaveRole,
    canLinkMembers,
    groups,
    membershipsByProfile,
    unlinkedMembersOf,
    handleLink,
    handleUnlink,
  };
}
