import type { Tables } from '@/libs/supabase/types/database.type';
import type { PermissionKey } from '@/types/permission.type';
import type { RoleColor, RoleIcon } from '@/types/role.type';

/**
 * Chức danh của thành viên trong nhóm: 1 dòng bảng `member_titles`,
 * kèm quyền Phạm vi nhóm (`select('*, title_permissions(permission_key)')`).
 */
export type TMemberTitle = Omit<Tables<'member_titles'>, 'color' | 'icon'> & {
  color: RoleColor;
  icon: RoleIcon | null;
  title_permissions: { permission_key: PermissionKey }[];
};

/** Dữ liệu tạo mới hoặc cập nhật chức danh (quyền được lưu riêng bằng `savePermissions`). */
export type TMemberTitleSave = Omit<TMemberTitle, 'created_at' | 'updated_at' | 'title_permissions'> &
  Partial<Pick<TMemberTitle, 'created_at' | 'updated_at'>>;
