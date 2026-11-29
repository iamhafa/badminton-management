import type { TProfileWithRole } from '@/types/profile.type';
import { SupabaseClientApi } from '../client/supabase.client';

/** Hồ sơ tài khoản đăng nhập: bảng `profiles` join `roles`. */
export class ProfileApi extends SupabaseClientApi {
  /** Lấy hồ sơ và vai trò của tài khoản đang đăng nhập theo `auth.uid()`. */
  static async fetchByUserId(userId: string): Promise<TProfileWithRole | null> {
    const { data, error } = await this.database.from('profiles').select('*, roles(*)').eq('id', userId).maybeSingle();

    if (error) throw error;
    return data as TProfileWithRole | null;
  }
}
