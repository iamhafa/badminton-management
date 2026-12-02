import type { PermissionKey } from '@/types/permission.type';
import type { TRole, TRoleSave } from '@/types/role.type';
import { SupabaseClientApi } from '../client/supabase.client';

/** Vai trò hệ thống (tài khoản đăng nhập): bảng `roles` kèm quyền ở bảng nối `role_permissions`. */
export class RoleApi extends SupabaseClientApi {
  /** Lấy danh sách vai trò kèm quyền, sắp theo thứ tự hiển thị rồi thời điểm tạo. */
  static async fetchAll(): Promise<TRole[]> {
    const { data, error } = await this.database
      .from('roles')
      .select('*, role_permissions(permission_key)')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;

    return data as TRole[];
  }

  /** Tạo mới hoặc ghi đè 1 vai trò (id do app sinh). Quyền được lưu riêng bằng `savePermissions`. */
  static async save(role: TRoleSave): Promise<void> {
    const { error } = await this.database.from('roles').upsert(role);
    if (error) throw error;
  }

  /** Ghi đè toàn bộ quyền của 1 vai trò: xóa quyền không còn trong danh sách rồi upsert phần còn lại. */
  static async savePermissions(roleId: string, permissionKeys: PermissionKey[]): Promise<void> {
    const keys = [...new Set(permissionKeys)];

    const removal = this.database.from('role_permissions').delete().eq('role_id', roleId);
    const { error: deleteError } =
      keys.length > 0 ? await removal.not('permission_key', 'in', `(${keys.join(',')})`) : await removal;
    if (deleteError) throw deleteError;

    if (keys.length === 0) return;
    const { error } = await this.database
      .from('role_permissions')
      .upsert(keys.map((permission_key) => ({ role_id: roleId, permission_key })));
    if (error) throw error;
  }

  /**
   * Xóa hẳn 1 vai trò. Khóa ngoại `profiles.role_id` là `on delete set null`,
   * nên các tài khoản đang giữ vai trò này tự chuyển về không có vai trò; `role_permissions` xóa theo (`cascade`).
   */
  static async delete(id: string): Promise<void> {
    const { error } = await this.database.from('roles').delete().eq('id', id);
    if (error) throw error;
  }
}
