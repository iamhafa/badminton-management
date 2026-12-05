import type { PermissionKey } from '@/types/permission.type';
import type { TMemberTitle, TMemberTitleSave } from '@/types/member-title.type';
import { isEmpty } from 'lodash';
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

  /** Tạo mới hoặc ghi đè 1 chức danh cùng toàn bộ quyền trong 1 transaction (hàm `save_member_title`). */
  static async save(title: TMemberTitleSave, permissionKeys: PermissionKey[]): Promise<void> {
    const { error } = await this.database.rpc('save_member_title', {
      p_title: title,
      p_permissions: [...new Set(permissionKeys)],
    });
    if (error) throw error;
  }

  /** Xóa hẳn 1 chức danh. `members.title_id` là `on delete set null`, `title_permissions` xóa theo. */
  static async delete(id: string): Promise<void> {
    const { data, error } = await this.database.from('member_titles').delete().eq('id', id).select('id');
    if (error) throw error;
    if (isEmpty(data)) throw new Error('Không xóa được chức danh: chức danh không tồn tại hoặc bạn không có quyền.');
  }
}
