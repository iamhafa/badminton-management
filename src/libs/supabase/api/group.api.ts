import type { TGroup, TGroupSave } from '@/types/group.type';
import { isEmpty } from 'lodash';
import { SupabaseClientApi } from '../client/supabase.client';

/** Nhóm chơi: bảng `groups` + thành viên trong bảng `members`. */
export class GroupApi extends SupabaseClientApi {
  /** Lấy danh sách nhóm kèm thành viên (gồm `title_id`, `profile_id`), sắp theo thời gian tạo. */
  static async fetchAll(): Promise<TGroup[]> {
    const { data, error } = await this.database
      .from('groups')
      .select('*, members(*)')
      .order('created_at', { ascending: true })
      .order('position', {
        referencedTable: 'members',
        ascending: true,
      });
    if (error) throw error;

    // `gender` của thành viên đã được database kiểm tra bằng `check`, chỉ thu hẹp kiểu.
    return data as TGroup[];
  }

  /**
   * Tạo mới hoặc ghi đè 1 nhóm cùng toàn bộ danh sách thành viên, trong 1 transaction (hàm `save_group`).
   * Mỗi thành viên mang `title_id` (chức danh); `profile_id` (liên kết tài khoản) không đi qua đây mà do `ProfileApi.linkMember` quản lý.
   * Thành viên không còn trong danh sách sẽ bị xóa khỏi nhóm; lịch sử buổi chơi không bị ảnh hưởng.
   */
  static async save({ members, ...group }: TGroupSave): Promise<void> {
    const { error } = await this.database.rpc('save_group', {
      p_group: group,
      p_members: members,
    });
    if (error) throw error;
  }

  /**
   * Xóa hẳn 1 nhóm. Thành viên bị xóa theo (`members.group_id` là `on delete cascade`);
   * buổi chơi cũ về `group_id = null` (`on delete set null`) nhưng vẫn giữ `group_name`.
   */
  static async delete(id: string): Promise<void> {
    const { data, error } = await this.database.from('groups').delete().eq('id', id).select('id');
    if (error) throw error;
    if (isEmpty(data)) throw new Error('Không xóa được nhóm: nhóm không tồn tại hoặc bạn không có quyền.');
  }
}
