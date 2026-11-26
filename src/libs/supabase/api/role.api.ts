import type { TRole, TRoleSave } from '@/types/role.type';
import { SupabaseClientApi } from '../client/supabase.client';

/** Vai trò dùng chung toàn CLB: bảng `roles`. */
export class RoleApi extends SupabaseClientApi {
  /** Lấy danh sách vai trò, sắp theo thứ tự hiển thị rồi thời điểm tạo. */
  static async fetchAll(): Promise<TRole[]> {
    const { data, error } = await this.database
      .from('roles')
      .select('*')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;

    return data as TRole[];
  }

  /** Tạo mới hoặc ghi đè 1 vai trò (id do app sinh). */
  static async save(role: TRoleSave): Promise<void> {
    const { error } = await this.database.from('roles').upsert(role);
    if (error) throw error;
  }

  /**
   * Xóa hẳn 1 vai trò. Khóa ngoại `members.role_id` là `on delete set null`,
   * nên các thành viên đang giữ vai trò này tự chuyển về Thành viên thường (`role_id = null`).
   */
  static async delete(id: string): Promise<void> {
    const { error } = await this.database.from('roles').delete().eq('id', id);
    if (error) throw error;
  }
}
