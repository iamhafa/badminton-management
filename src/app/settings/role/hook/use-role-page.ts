'use client';

import { asRole, useAppAbility } from '@/auth';
import { toast } from '@/components/ui/toast';
import { useQueryProfiles } from '@/hook/use-query-profile';
import { useDeleteRoleMutation, useQueryRoles, useSaveRoleMutation } from '@/hook/use-query-role';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TRole } from '@/types/role.type';
import { errorMessage } from '@/utils/error.util';
import { isNil } from 'lodash';
import { useState } from 'react';
import type { RoleFormValues } from '../schema/role.schema';
import { buildRoleSave, countAccountsWithRole } from '../utils/draft.util';

/** State và thao tác của trang Phân quyền (vai trò hệ thống). `page.tsx` chỉ lo hiển thị. */
export function useRolesPage() {
  const ability = useAppAbility();
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');
  const { data: roles, isPending: loadingRoles, error: rolesError } = useQueryRoles();
  const { data: profiles } = useQueryProfiles();
  const { mutateAsync: saveRole } = useSaveRoleMutation();
  const { mutateAsync: deleteRole } = useDeleteRoleMutation();

  const loading: boolean = loadingRoles;
  const loadErrorMessage = rolesError ? `Không tải được danh sách vai trò: ${errorMessage(rolesError)}` : null;

  /** Mỗi lúc chỉ mở 1 form: 'new' = thêm mới, id = sửa dòng đó, null = không mở. */
  const [formTarget, setFormTarget] = useState<'new' | string | null>(null);
  const creating: boolean = formTarget === 'new';
  const editingId: string | null = creating ? null : formTarget;
  function canEditRole(role: TRole): boolean {
    return ability.can('update', asRole(role));
  }
  function canDeleteRole(role: TRole): boolean {
    return ability.can('delete', asRole(role));
  }
  function roleLockReason(role: TRole): string | null {
    const subject = asRole(role);
    if (ability.can('update', subject) && ability.can('delete', subject)) return null;
    return (
      ability.relevantRuleFor('update', subject)?.reason ??
      ability.relevantRuleFor('delete', subject)?.reason ??
      'Vai trò này không thể chỉnh sửa hay xóa.'
    );
  }

  function openCreating(): void {
    setFormTarget('new');
  }
  function openEditing(id: string): void {
    const role: TRole | undefined = roles.find((r) => r.id === id);
    if (isNil(role) || !ability.can('update', asRole(role))) return;
    setFormTarget(id);
  }
  function closeForm(): void {
    setFormTarget(null);
  }
  const disabled: boolean = !cloudOnline;

  function findDuplicate(name: string, exceptId?: string): TRole | undefined {
    const key: string = name.trim().toLowerCase();
    return roles.find((r) => r.id !== exceptId && r.name.trim().toLowerCase() === key);
  }

  /** Số tài khoản đăng nhập đang giữ vai trò này (`profiles.role_id`). */
  function accountsUsingCount(roleId: string): number {
    return countAccountsWithRole(profiles, roleId);
  }

  /** Lưu vai trò kèm quyền trong 1 transaction. Trả về thông báo lỗi, hoặc `null` nếu thành công. */
  async function persist(id: string, position: number, values: RoleFormValues): Promise<string | null> {
    try {
      await saveRole({ role: buildRoleSave(id, position, values), permissionKeys: values.permissions });
      closeForm();
      return null;
    } catch (err) {
      return `Lưu thất bại: ${errorMessage(err)}`;
    }
  }

  async function handleAdd(values: RoleFormValues): Promise<string | null> {
    const name: string = values.name.trim();
    if (findDuplicate(name)) {
      return `Vai trò "${name}" đã có trong danh sách.`;
    }

    const nextPosition: number = roles.reduce((max, r) => Math.max(max, r.position), -1) + 1;
    const error: string | null = await persist(crypto.randomUUID(), nextPosition, values);
    if (error === null) toast.add({ type: 'success', title: `Đã thêm vai trò "${name}"` });
    return error;
  }

  async function handleSaveEdit(role: TRole, values: RoleFormValues): Promise<string | null> {
    const subject = asRole(role);
    if (!ability.can('update', subject)) {
      return ability.relevantRuleFor('update', subject)?.reason ?? 'Vai trò này không thể chỉnh sửa hay xóa.';
    }

    const name: string = values.name.trim();
    if (findDuplicate(name, role.id)) {
      return `Vai trò "${name}" đã có trong danh sách.`;
    }

    const error: string | null = await persist(role.id, role.position, values);
    if (error === null) toast.add({ type: 'success', title: `Đã cập nhật vai trò "${name}"` });
    return error;
  }

  async function handleDelete(role: TRole): Promise<void> {
    const subject = asRole(role);
    if (!ability.can('delete', subject)) {
      toast.add({
        type: 'error',
        title: ability.relevantRuleFor('delete', subject)?.reason ?? 'Vai trò này không thể chỉnh sửa hay xóa.',
        priority: 'high',
      });
      return;
    }

    const accountCount: number = accountsUsingCount(role.id);
    const accountNote: string =
      accountCount > 0
        ? ` Hiện có ${accountCount} tài khoản đang giữ vai trò này sẽ không còn vai trò nào (chỉ được xem).`
        : ' Các tài khoản đang giữ vai trò này (nếu có) sẽ không còn vai trò nào.';

    const ok: boolean = await confirm({
      title: `Xóa vai trò "${role.name}"?`,
      description: `Vai trò sẽ bị xóa vĩnh viễn và không khôi phục được.${accountNote}`,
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
    canEditRole,
    canDeleteRole,
    roleLockReason,
    openCreating,
    openEditing,
    closeForm,
    accountsUsingCount,
    handleAdd,
    handleSaveEdit,
    handleDelete,
  };
}
