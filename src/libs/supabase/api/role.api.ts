import type { PermissionKey } from '@/types/permission.type';
import type { TRole, TRoleSave } from '@/types/role.type';
import { isEmpty } from 'lodash';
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

  /** Tạo mới hoặc ghi đè 1 vai trò cùng toàn bộ quyền trong 1 transaction (hàm `save_role`). */
  static async save(role: TRoleSave, permissionKeys: PermissionKey[]): Promise<void> {
    const { error } = await this.database.rpc('save_role', {
      p_role: role,
      p_permissions: [...new Set(permissionKeys)],
    });
    if (error) throw error;
  }

  /**
   * Xóa hẳn 1 vai trò. Khóa ngoại `profiles.role_id` là `on delete set null`,
   * nên các tài khoản đang giữ vai trò này tự chuyển về không có vai trò; `role_permissions` xóa theo (`cascade`).
   */
  static async delete(id: string): Promise<void> {
    const { data, error } = await this.database.from('roles').delete().eq('id', id).select('id');
    if (error) throw error;
    if (isEmpty(data)) throw new Error('Không xóa được vai trò: vai trò không tồn tại hoặc bạn không có quyền.');
  }
}
