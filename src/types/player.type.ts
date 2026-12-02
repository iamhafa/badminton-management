import type { Tables } from '@/libs/supabase/types/database.type';
import type { RoleColor, RoleIcon } from '@/types/role.type';

export type Gender = 'MALE' | 'FEMALE';
export type MemberType = 'REGULAR' | 'GUEST';
// Nguồn của khách vãng lai: Bạn bè/người quen hoặc tuyển từ Facebook
export type GuestSource = 'FRIEND' | 'FACEBOOK';

/**
 * Thành viên cố định của nhóm: 1 dòng bảng `members`.
 * `gender` được thu hẹp kiểu theo ràng buộc `check` trong database (kiểu sinh tự động chỉ là `string`).
 */
export type TMember = Omit<Tables<'members'>, 'gender'> & {
  gender: Gender;
};

/** Thông tin thành viên khi lưu nhóm (thứ tự trong mảng = thứ tự hiển thị). */
export type TMemberDraft = Pick<TMember, 'id' | 'name' | 'gender' | 'title_id'>;

/**
 * Người chơi đang được chọn ở màn hình tính tiền (thành viên cố định hoặc khách vãng lai).
 * Đặt tên field theo cột của bảng `session_players` để kết quả tính tiền lưu thẳng được.
 */
export type TParticipant = {
  id: string; // = session_players.player_id
  name: string;
  gender: Gender;
  type: MemberType;
  guest_source: GuestSource | null; // chỉ dành cho khách vãng lai
  role: string | null; // snapshot tên vai trò tại thời điểm chơi (chỉ dành cho thành viên cố định)
  role_color: RoleColor | null; // snapshot màu badge vai trò
  role_icon: RoleIcon | null; // snapshot icon badge vai trò
  drinks_water: boolean;
};
