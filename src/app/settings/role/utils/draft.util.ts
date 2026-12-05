import type { TRole, TRoleSave } from '@/types/role.type';
import type { RoleFormValues } from '../schema/role.schema';

export const NEW_ROLE_DRAFT: RoleFormValues = {
  name: '',
  description: '',
  color: 'slate',
  icon: '',
  permissions: [],
};

/** Bản nháp form từ vai trò có sẵn (khi sửa): khóa quyền lấy từ bảng nối `role_permissions`. */
export function roleToDraft(role: TRole): RoleFormValues {
  return {
    name: role.name,
    description: role.description ?? '',
    color: role.color,
    icon: role.icon ?? '',
    permissions: role.role_permissions.map((p) => p.permission_key),
  };
}

/** Dựng dòng `roles` để lưu (không gồm quyền); `''` thành `null` tại đây. */
export function buildRoleSave(id: string, position: number, values: RoleFormValues): TRoleSave {
  return {
    id,
    name: values.name.trim(),
    description: values.description?.trim() || null,
    color: values.color,
    icon: values.icon || null,
    position,
  };
}

/** Số tài khoản (`profiles`) đang giữ vai trò `roleId` (`profiles.role_id`). */
export function countAccountsWithRole(profiles: { role_id: string | null }[], roleId: string): number {
  return profiles.filter((p) => p.role_id === roleId).length;
}
