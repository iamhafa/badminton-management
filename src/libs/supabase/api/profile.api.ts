import type { PermissionKey, TMembership } from '@/types/permission.type';
import type { TMember } from '@/types/player.type';
import type { TProfile, TProfileWithRole } from '@/types/profile.type';
import { SupabaseClientApi } from '../client/supabase.client';

/** Liên kết của 1 tài khoản kèm quyền Phạm vi nhóm của chức danh thành viên đó (`null` nếu chưa có chức danh). */
export type TMembershipWithTitlePermissions = {
  group_id: string;
  member: TMember;
  title_permissions: PermissionKey[];
};

/** Hồ sơ tài khoản đăng nhập: bảng `profiles` join `roles` (+ `role_permissions`), và liên kết `members.profile_id`. */
export class ProfileApi extends SupabaseClientApi {
  private static readonly PROFILE_SELECT = '*, roles(*, role_permissions(permission_key))';

  /** Lấy hồ sơ, vai trò và quyền của tài khoản đang đăng nhập theo `auth.uid()`. */
  static async fetchByUserId(userId: string): Promise<TProfileWithRole | null> {
    const { data, error } = await this.database.from('profiles').select(this.PROFILE_SELECT).eq('id', userId).maybeSingle();

    if (error) throw error;
    return data as TProfileWithRole | null;
  }

  /** Lấy mọi tài khoản kèm vai trò, theo thứ tự tạo. RLS chỉ trả đủ danh sách cho người có quyền `role:manage`. */
  static async fetchAll(): Promise<TProfileWithRole[]> {
    const { data, error } = await this.database
      .from('profiles')
      .select(this.PROFILE_SELECT)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data as TProfileWithRole[];
  }

  /**
   * Đổi vai trò của 1 tài khoản (`null` = không có vai trò). Database chặn tự đổi vai trò của mình và việc
   * người không phải quản trị viên gán / gỡ vai trò Quản trị viên; lỗi trả về mang thông báo tiếng Việt.
   */
  static async updateRole(userId: string, roleId: string | null): Promise<void> {
    const { data, error } = await this.database.from('profiles').update({ role_id: roleId }).eq('id', userId).select('id');
    if (error) throw error;
    // RLS lọc hết dòng (không đủ quyền) thì update không báo lỗi mà trả về 0 dòng.
    if (data.length === 0) throw new Error('Không đổi được vai trò: tài khoản không tồn tại hoặc bạn không có quyền.');
  }

  /** Mọi liên kết tài khoản <-> thành viên (các `members` có `profile_id`), kèm hồ sơ (email) tài khoản. */
  static async fetchMemberships(): Promise<TMembership[]> {
    const { data, error } = await this.database
      .from('members')
      .select('*, profiles!members_profile_id_fkey(*)')
      .not('profile_id', 'is', null)
      .order('created_at', { ascending: true });
    if (error) throw error;

    return (data ?? []).flatMap(({ profiles, ...member }) =>
      profiles ? [{ group_id: member.group_id, member: member as TMember, profile: profiles as TProfile }] : [],
    );
  }

  /** Liên kết của 1 tài khoản kèm quyền Phạm vi nhóm của chức danh, dùng để dựng ability phía app. */
  static async fetchMembershipsByUserId(userId: string): Promise<TMembershipWithTitlePermissions[]> {
    const { data, error } = await this.database
      .from('members')
      .select('*, member_titles(title_permissions(permission_key))')
      .eq('profile_id', userId);
    if (error) throw error;

    return (data ?? []).map(({ member_titles, ...member }) => ({
      group_id: member.group_id,
      member: member as TMember,
      title_permissions: (member_titles?.title_permissions ?? []).map((tp) => tp.permission_key as PermissionKey),
    }));
  }

  /**
   * Liên kết (hoặc gỡ liên kết khi `profileId = null`) 1 thành viên với 1 tài khoản.
   * Database chỉ cho quản trị viên sửa cột này và chặn 1 tài khoản liên kết 2 thành viên trong cùng nhóm.
   */
  static async linkMember(memberId: string, profileId: string | null): Promise<void> {
    const { data, error } = await this.database.from('members').update({ profile_id: profileId }).eq('id', memberId).select('id');
    if (error) throw error;
    if (data.length === 0) throw new Error('Không cập nhật được liên kết: thành viên không tồn tại hoặc bạn không có quyền.');
  }
}
