'use client';

import { asGroup, useAppAbility } from '@/auth';
import { toast } from '@/components/ui/toast';
import { useQueryCourts } from '@/hook/use-query-court';
import { useMutateDeleteGroup, useMutateSaveGroup, useQueryGroups } from '@/hook/use-query-group';
import { useQuerySessions } from '@/hook/use-query-session';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroup, TGroupSave } from '@/types/group.type';
import type { TMember } from '@/types/player.type';
import { nowIso } from '@/utils/date.util';
import { errorMessage } from '@/utils/error.util';
import { isNil, some } from 'lodash';
import { useRouter } from 'next/navigation';
import { useBoolean } from 'usehooks-ts';
import type { GroupDraft } from '../schema/group.schema';
import { deleteGroupConfirmOptions } from '../utils/delete-group.util';

/** State và thao tác của trang danh sách nhóm. `page.tsx` chỉ lo hiển thị. */
export function useGroupsPage() {
  const router = useRouter();
  const ability = useAppAbility();
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: groups, isPending: groupIsPending, error: groupError } = useQueryGroups();
  const { data: courts, isPending: courtIsPending, error: courtError } = useQueryCourts();
  const { data: sessions, isPending: sessionIsPending, error: sessionError } = useQuerySessions();
  const { mutateAsync: saveGroup, isPending: saveGroupPending } = useMutateSaveGroup();
  const { mutateAsync: deleteGroup } = useMutateDeleteGroup();

  const loading: boolean = groupIsPending || courtIsPending || sessionIsPending || saveGroupPending;
  const loadError = groupError ?? courtError ?? sessionError;
  const loadErrorMessage = loadError ? `Không tải được danh sách nhóm: ${errorMessage(loadError)}` : null;
  /** Trang này chỉ có form tạo nhóm (sửa nhóm nằm ở trang chi tiết). */
  const { value: creating, setTrue: openCreating, setFalse: closeForm } = useBoolean(false);
  const disabled: boolean = !cloudOnline;

  /** Chỉ người có quyền quản trị nhóm mới được tạo nhóm. */
  const canCreateGroup: boolean = ability.can('create', 'Group');

  /** Liên kết tài khoản với thành viên (`members.profile_id`): cần cả `group:admin` và `role:manage`. */
  const canLinkMembers: boolean = ability.can('update', 'Member', 'profile_id');
  /**
   * Xóa được nhóm này: cần `group:admin` (`group:manage` chỉ sửa nhóm). Nếu nhóm có thành viên đã liên kết
   * tài khoản thì còn cần quyền liên kết, vì xóa nhóm sẽ xóa luôn các thành viên đó (DB chặn bằng trigger).
   */
  function canDeleteGroup(group: TGroup): boolean {
    const hasLinkedMember: boolean = some(group.members, (m: TMember) => !isNil(m.profile_id));
    return ability.can('delete', asGroup({ id: group.id })) && (!hasLinkedMember || canLinkMembers);
  }

  function duplicateNameError(name: string, exceptId?: string): string | null {
    const key = name.trim().toLowerCase();
    const dup = groups.find((g: TGroup) => g.id !== exceptId && g.name.trim().toLowerCase() === key);
    return dup ? `Nhóm "${name}" đã tồn tại.` : null;
  }

  async function handleCreate(draft: GroupDraft): Promise<string | null> {
    if (!canCreateGroup) return 'Chỉ người có quyền quản trị nhóm mới được tạo nhóm.';
    const dupError = duplicateNameError(draft.name);
    if (dupError) return dupError;
    const now = nowIso();
    const group: TGroupSave = {
      id: crypto.randomUUID(),
      ...draft,
      default_court_id: draft.default_court_id || null, // form dùng '' cho "chưa chọn"
      members: [],
      created_at: now,
      updated_at: now,
    };
    try {
      await saveGroup(group);
      closeForm();
      toast.add({ type: 'success', title: `Đã tạo nhóm "${group.name}"` });
      router.push(`/settings/group/${group.id}`);
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  /** Số buổi chơi đã lưu của nhóm. */
  function sessionCountOf(groupId: string): number {
    return sessions.filter((s) => s.group_id === groupId).length;
  }

  async function handleDelete(group: TGroup): Promise<void> {
    if (!canDeleteGroup(group)) return;
    if (!(await confirm(deleteGroupConfirmOptions(group, sessionCountOf(group.id))))) return;
    try {
      await deleteGroup(group.id);
      toast.add({ type: 'success', title: `Đã xóa nhóm "${group.name}"` });
    } catch (err) {
      toast.add({ type: 'error', title: `Xóa thất bại: ${errorMessage(err)}`, priority: 'high' });
    }
  }

  function courtName(id: string | null): string | undefined {
    return courts.find((court) => court.id === id)?.name;
  }

  return {
    groups,
    courts,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    canCreateGroup,
    canDeleteGroup,
    openCreating,
    closeForm,
    courtName,
    sessionCountOf,
    handleCreate,
    handleDelete,
  };
}
