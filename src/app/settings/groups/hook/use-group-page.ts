'use client';

import { GroupSubject, useAuth } from '@/auth';
import { toast } from '@/components/ui/toast';
import { useQueryCourts } from '@/hook/use-query-court';
import { useMutateDeleteGroup, useMutateSaveGroup, useQueryGroups } from '@/hook/use-query-group';
import { useQuerySessions } from '@/hook/use-query-session';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroup, TGroupSave } from '@/types/group.type';
import { nowIso } from '@/utils/date.util';
import { errorMessage } from '@/utils/error.util';
import { subject } from '@casl/ability';
import { useRouter } from 'next/navigation';
import { useBoolean } from 'usehooks-ts';
import type { GroupDraft } from '../schema/group.schema';
import { deleteGroupConfirmOptions } from '../utils/delete-group.util';

/** State và thao tác của trang danh sách nhóm. `page.tsx` chỉ lo hiển thị. */
export function useGroupsPage() {
  const router = useRouter();
  const { isAdmin, ability } = useAuth();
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

  /** Chỉ Admin tạo được nhóm. */
  const canCreateGroup: boolean = isAdmin;

  /** Có `group:manage` trên đúng nhóm này (sửa/xóa nhóm, quản lý thành viên). */
  function canManageGroup(groupId: string): boolean {
    return ability.can('group:manage', subject(GroupSubject, { id: groupId }));
  }

  function duplicateNameError(name: string, exceptId?: string): string | null {
    const key = name.trim().toLowerCase();
    const dup = groups.find((g: TGroup) => g.id !== exceptId && g.name.trim().toLowerCase() === key);
    return dup ? `Nhóm "${name}" đã tồn tại.` : null;
  }

  async function handleCreate(draft: GroupDraft): Promise<string | null> {
    if (!canCreateGroup) return 'Chỉ quản trị viên mới được tạo nhóm.';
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
      router.push(`/settings/groups/${group.id}`);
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
    if (!canManageGroup(group.id)) return;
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
    canManageGroup,
    openCreating,
    closeForm,
    courtName,
    sessionCountOf,
    handleCreate,
    handleDelete,
  };
}
