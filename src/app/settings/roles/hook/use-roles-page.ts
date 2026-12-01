'use client';

import { toast } from '@/components/ui/toast';
import { useQueryGroups } from '@/hook/use-query-group';
import { useDeleteRoleMutation, useQueryRoles, useSaveRoleMutation } from '@/hook/use-query-role';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TRole, TRoleSave } from '@/types/role.type';
import { errorMessage } from '@/utils/error.util';
import { useState } from 'react';
import type { RoleFormValues } from '../schema/role.schema';

/** State và thao tác của trang Vai trò & phân quyền. `page.tsx` chỉ lo hiển thị. */
export function useRolesPage() {
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: roles, isPending: loadingRoles, error: rolesError } = useQueryRoles();
  const { data: groups } = useQueryGroups();
  const { mutateAsync: saveRole } = useSaveRoleMutation();
  const { mutateAsync: deleteRole } = useDeleteRoleMutation();

  const loading: boolean = loadingRoles;
  const loadErrorMessage = rolesError ? `Không tải được danh sách vai trò: ${errorMessage(rolesError)}` : null;

  /** Mỗi lúc chỉ mở 1 form: `'new'` = form thêm vai trò, id = form sửa vai trò đó, null = không mở form nào. */
  const [formTarget, setFormTarget] = useState<'new' | string | null>(null);
  const creating: boolean = formTarget === 'new';
  const editingId: string | null = formTarget === 'new' ? null : formTarget;
  const disabled: boolean = !cloudOnline;

  function openCreating(): void {
    setFormTarget('new');
  }

  function openEditing(id: string): void {
    setFormTarget(id);
  }

  function closeForm(): void {
    setFormTarget(null);
  }

  function findDuplicate(name: string, exceptId?: string): TRole | undefined {
    const key: string = name.trim().toLowerCase();
    return roles.find((r) => r.id !== exceptId && r.name.trim().toLowerCase() === key);
  }

  /** Số lượng thành viên trên toàn bộ các nhóm đang giữ vai trò này. */
  function membersUsingCount(roleId: string): number {
    return groups.reduce((total, group) => total + group.members.filter((m) => m.role_id === roleId).length, 0);
  }

  async function handleAdd(values: RoleFormValues): Promise<string | null> {
    const name: string = values.name.trim();
    if (findDuplicate(name)) {
      return `Vai trò "${name}" đã có trong danh sách.`;
    }

    const nextPosition: number = roles.reduce((max, r) => Math.max(max, r.position), -1) + 1;
    const newRole: TRoleSave = {
      id: crypto.randomUUID(),
      name,
      description: values.description?.trim() || null,
      color: values.color,
      icon: values.icon || null,
      permissions: values.permissions,
      position: nextPosition,
    };

    try {
      await saveRole(newRole);
      closeForm();
      toast.add({ type: 'success', title: `Đã thêm vai trò "${name}"` });
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleSaveEdit(role: TRole, values: RoleFormValues): Promise<string | null> {
    const name: string = values.name.trim();
    if (findDuplicate(name, role.id)) {
      return `Vai trò "${name}" đã có trong danh sách.`;
    }

    const updated: TRoleSave = {
      id: role.id,
      name,
      description: values.description?.trim() || null,
      color: values.color,
      icon: values.icon || null,
      permissions: values.permissions,
      position: role.position,
    };

    try {
      await saveRole(updated);
      closeForm();
      toast.add({ type: 'success', title: `Đã cập nhật vai trò "${name}"` });
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleDelete(role: TRole): Promise<void> {
    const memberCount: number = membersUsingCount(role.id);
    const memberNote: string =
      memberCount > 0
        ? ` Hiện có ${memberCount} thành viên đang giữ vai trò này sẽ trở thành Thành viên thường.`
        : ' Các thành viên đang giữ vai trò này (nếu có) sẽ trở thành Thành viên thường.';

    const ok: boolean = await confirm({
      title: `Xóa vai trò "${role.name}"?`,
      description: `Vai trò sẽ bị xóa vĩnh viễn và không khôi phục được.${memberNote}`,
      confirmLabel: 'Xóa vai trò',
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteRole(role.id);
      if (editingId === role.id) closeForm();
      toast.add({ type: 'success', title: `Đã xóa vai trò "${role.name}"` });
    } catch (err) {
      toast.add({ type: 'error', title: `Xóa thất bại: ${errorMessage(err)}`, priority: 'high' });
    }
  }

  return {
    roles,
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
