import type { PermissionKey } from '@/types/permission.type';
import type { TMemberTitle, TMemberTitleSave } from '@/types/member-title.type';
import { SupabaseClientApi } from '../client/supabase.client';

/** Chức danh của thành viên trong nhóm: bảng `member_titles` và `title_permissions`. */
export class MemberTitleApi extends SupabaseClientApi {
  /** Lấy danh sách chức danh kèm quyền, sắp theo thứ tự hiển thị rồi thời điểm tạo. */
  static async fetchAll(): Promise<TMemberTitle[]> {
    const { data, error } = await this.database
      .from('member_titles')
      .select('*, title_permissions(permission_key)')
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw error;

    return data as TMemberTitle[];
  }

  /** Tạo mới hoặc ghi đè 1 chức danh (id do app sinh). Quyền lưu riêng bằng `savePermissions`. */
  static async save(title: TMemberTitleSave): Promise<void> {
    const { error } = await this.database.from('member_titles').upsert(title);
    if (error) throw error;
  }

  /** Ghi đè toàn bộ quyền của 1 chức danh: xóa quyền cũ rồi thêm danh sách mới. */
  static async savePermissions(titleId: string, keys: PermissionKey[]): Promise<void> {
    const { error: deleteError } = await this.database.from('title_permissions').delete().eq('title_id', titleId);
    if (deleteError) throw deleteError;

    if (keys.length === 0) return;

    const rows = Array.from(new Set(keys)).map((permission_key) => ({
      title_id: titleId,
      permission_key,
    }));
    const { error } = await this.database.from('title_permissions').insert(rows);
    if (error) throw error;
  }

  /** Xóa hẳn 1 chức danh. `members.title_id` là `on delete set null`, `title_permissions` xóa theo. */
  static async delete(id: string): Promise<void> {
    const { error } = await this.database.from('member_titles').delete().eq('id', id);
    if (error) throw error;
  }
}
