'use client';

import { toast } from '@/components/ui/toast';
import { useQueryCourts } from '@/hook/use-query-court';
import { useMutateDeleteGroup, useMutateSaveGroup, useQueryGroups } from '@/hook/use-query-group';
import { useQuerySessions } from '@/hook/use-query-session';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroup, TGroupSave } from '@/types/group.type';
import { nowIso } from '@/utils/date.util';
import { errorMessage } from '@/utils/error.util';
import { useRouter } from 'next/navigation';
import { useBoolean } from 'usehooks-ts';
import type { GroupDraft } from '../schema/group.schema';
import { deleteGroupConfirmOptions } from '../utils/delete-group.util';

/** State và thao tác của trang danh sách nhóm. `page.tsx` chỉ lo hiển thị. */
export function useGroupsPage() {
  const router = useRouter();
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: groups, isPending: groupIsPending, error: groupError } = useQueryGroups();
  const { data: courts, isPending: courtIsPending, error: courtError } = useQueryCourts();
  const { data: sessions, isPending: sessionIsPending, error: sessionError } = useQuerySessions();
  const { mutateAsync: saveGroup, isPending: saveGroupPending } = useMutateSaveGroup();
  const { mutateAsync: deleteGroup } = useMutateDeleteGroup();

  const loading: boolean = groupIsPending || courtIsPending || sessionIsPending || saveGroupPending;
  const loadError = groupError ?? courtError ?? sessionError;
  const loadErrorMessage = loadError ? `Không tải được danh sách nhóm: ${errorMessage(loadError)}` : null;
  const { value: creating, setTrue: openCreating, setFalse: closeCreating } = useBoolean(false);
  const disabled: boolean = !cloudOnline;

  function duplicateNameError(name: string, exceptId?: string): string | null {
    const key = name.trim().toLowerCase();
    const dup = groups.find((g: TGroup) => g.id !== exceptId && g.name.trim().toLowerCase() === key);
    return dup ? `Nhóm "${name}" đã tồn tại.` : null;
  }

  async function handleCreate(draft: GroupDraft): Promise<string | null> {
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
      closeCreating();
      toast.add({ type: 'success', title: `Đã tạo nhóm "${group.name}"` });
      router.push(`/settings/groups/${group.id}`);
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleDelete(group: TGroup): Promise<void> {
    const sessionCount: number = sessions.filter((s) => s.group_id === group.id).length;
    if (!(await confirm(deleteGroupConfirmOptions(group, sessionCount)))) return;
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
    sessions,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    openCreating,
    closeCreating,
    courtName,
    handleCreate,
    handleDelete,
  };
}
