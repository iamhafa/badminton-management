import type { Tables } from '@/libs/supabase/types/database.type';
import type { TRole } from '@/types/role.type';

/** Tài khoản đăng nhập ánh xạ 1-1 với `auth.users`: 1 dòng bảng `profiles`. */
export type TProfile = Tables<'profiles'>;

/** Hồ sơ tài khoản kèm thông tin vai trò và quyền từ `role_permissions`. */
export type TProfileWithRole = TProfile & {
  roles: TRole | null;
};
