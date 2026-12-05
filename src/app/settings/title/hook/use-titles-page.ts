'use client';

import { toast } from '@/components/ui/toast';
import { useQueryGroups } from '@/hook/use-query-group';
import {
  useMutateDeleteMemberTitle,
  useMutateSaveMemberTitle,
  useMutateSaveTitlePermissions,
  useQueryMemberTitles,
} from '@/hook/use-query-member-title';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TMemberTitle } from '@/types/member-title.type';
import { errorMessage } from '@/utils/error.util';
import { useState } from 'react';
import type { TitleFormValues } from '../schema/title.schema';
import { buildTitleSave, countMembersWithTitle } from '../utils/draft.util';

/** State và thao tác của trang Chức danh. `page.tsx` chỉ lo hiển thị. */
export function useTitlesPage() {
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: titles, isPending: loading, error: titlesError } = useQueryMemberTitles();
  const { data: groups } = useQueryGroups();
  const { mutateAsync: saveTitle } = useMutateSaveMemberTitle();
  const { mutateAsync: saveTitlePermissions } = useMutateSaveTitlePermissions();
  const { mutateAsync: deleteTitle } = useMutateDeleteMemberTitle();

  const loadErrorMessage: string | null = titlesError ? `Không tải được danh sách chức danh: ${errorMessage(titlesError)}` : null;
  const disabled: boolean = !cloudOnline;

  /** Mỗi lúc chỉ mở 1 form: 'new' = thêm mới, id = sửa dòng đó, null = không mở. */
  const [formTarget, setFormTarget] = useState<'new' | string | null>(null);
  const creating: boolean = formTarget === 'new';
  const editingId: string | null = creating ? null : formTarget;
  function openCreating(): void {
    setFormTarget('new');
  }
  function openEditing(id: string): void {
    setFormTarget(id);
  }
  function closeForm(): void {
    setFormTarget(null);
  }

  function findDuplicate(name: string, exceptId?: string): TMemberTitle | undefined {
    const key: string = name.trim().toLowerCase();
    return titles.find((t) => t.id !== exceptId && t.name.trim().toLowerCase() === key);
  }

  /** Số thành viên trên toàn bộ các nhóm đang giữ chức danh này. */
  function membersUsingCount(titleId: string): number {
    return countMembersWithTitle(groups, titleId);
  }

  /** Lưu chức danh rồi ghi đè quyền. Trả về thông báo lỗi, hoặc `null` nếu thành công. */
  async function persist(id: string, position: number, values: TitleFormValues): Promise<string | null> {
    try {
      await saveTitle(buildTitleSave(id, position, values));
      await saveTitlePermissions({ titleId: id, permissionKeys: values.permissions });
      closeForm();
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleAdd(values: TitleFormValues): Promise<string | null> {
    const name: string = values.name.trim();
    if (findDuplicate(name)) {
      return `Chức danh "${name}" đã có trong danh sách.`;
    }

    const nextPosition: number = titles.reduce((max, t) => Math.max(max, t.position), -1) + 1;
    const error: string | null = await persist(crypto.randomUUID(), nextPosition, values);
    if (error === null) toast.add({ type: 'success', title: `Đã thêm chức danh "${name}"` });
    return error;
  }

  async function handleSaveEdit(title: TMemberTitle, values: TitleFormValues): Promise<string | null> {
    const name: string = values.name.trim();
    if (findDuplicate(name, title.id)) {
      return `Chức danh "${name}" đã có trong danh sách.`;
    }

    const error: string | null = await persist(title.id, title.position, values);
    if (error === null) toast.add({ type: 'success', title: `Đã cập nhật chức danh "${name}"` });
    return error;
  }

  async function handleDelete(title: TMemberTitle): Promise<void> {
    const memberCount: number = membersUsingCount(title.id);
    const memberNote: string =
      memberCount > 0
        ? ` Hiện có ${memberCount} thành viên đang giữ chức danh này sẽ trở thành Thành viên thường.`
        : ' Các thành viên đang giữ chức danh này (nếu có) sẽ trở thành Thành viên thường.';

    const ok: boolean = await confirm({
      title: `Xóa chức danh "${title.name}"?`,
      description: `Chức danh sẽ bị xóa vĩnh viễn và không khôi phục được.${memberNote}`,
      confirmLabel: 'Xóa chức danh',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteTitle(title.id);
      if (editingId === title.id) closeForm();
      toast.add({ type: 'success', title: `Đã xóa chức danh "${title.name}"` });
    } catch (err) {
      toast.add({ type: 'error', title: `Xóa thất bại: ${errorMessage(err)}`, priority: 'high' });
    }
  }

  return {
    titles,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    editingId,
    openCreating,
    openEditing,
    closeForm,
    membersUsingCount,
    handleAdd,
    handleSaveEdit,
    handleDelete,
  };
}
