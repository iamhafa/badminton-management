import type { Tables } from '@/libs/supabase/types/database.type';

/** Bảng màu preset cho badge vai trò (khớp giá trị cột `roles.color`). */
export type RoleColor = 'amber' | 'violet' | 'emerald' | 'sky' | 'rose' | 'slate';

/** Bộ icon preset cho badge vai trò (khớp giá trị cột `roles.icon`). */
export type RoleIcon = 'crown' | 'shield' | 'wallet' | 'star' | 'award' | 'feather' | 'wrench' | 'users';

export const ROLE_ICON_LABELS: Record<RoleIcon, string> = {
  crown: 'Vương miện',
  shield: 'Khiên',
  wallet: 'Ví tiền',
  star: 'Ngôi sao',
  award: 'Huy chương',
  feather: 'Lông cầu',
  wrench: 'Hậu cần',
  users: 'Quản lý',
};

/** Mã quyền hạn chức năng gắn với vai trò (lưu trong `roles.permissions`). */
export type PermissionKey =
  | 'session:write'
  | 'payment:mark'
  | 'group:manage'
  | 'court:manage'
  | 'shuttlecock:manage'
  | 'role:manage';

export type RoleColorMeta = {
  label: string;
  badgeClass: string;
  dotClass: string;
};

export const ROLE_COLORS: Record<RoleColor, RoleColorMeta> = {
  amber: {
    label: 'Vàng hổ phách',
    badgeClass: 'bg-amber-100 text-amber-800',
    dotClass: 'bg-amber-500',
  },
  violet: {
    label: 'Tím',
    badgeClass: 'bg-violet-100 text-violet-700',
    dotClass: 'bg-violet-500',
  },
  emerald: {
    label: 'Xanh ngọc',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  sky: {
    label: 'Xanh dương',
    badgeClass: 'bg-sky-100 text-sky-700',
    dotClass: 'bg-sky-500',
  },
  rose: {
    label: 'Hồng đỏ',
    badgeClass: 'bg-rose-100 text-rose-700',
    dotClass: 'bg-rose-500',
  },
  slate: {
    label: 'Xám trung tính',
    badgeClass: 'bg-slate-100 text-slate-700',
    dotClass: 'bg-slate-500',
  },
};

export type PermissionMeta = {
  key: PermissionKey;
  label: string;
  description: string;
  group: string;
};

export const PERMISSION_CATALOG: PermissionMeta[] = [
  {
    key: 'session:write',
    label: 'Tạo & quản lý buổi chơi',
    description: 'Tính tiền sân cầu, lưu buổi chơi mới và xóa lịch sử buổi chơi',
    group: 'Buổi chơi & Thu chi',
  },
  {
    key: 'payment:mark',
    label: 'Đánh dấu thanh toán',
    description: 'Xác nhận hoặc bỏ đánh dấu đã chuyển tiền cho người chơi',
    group: 'Buổi chơi & Thu chi',
  },
  {
    key: 'group:manage',
    label: 'Quản lý nhóm & thành viên',
    description: 'Thêm, sửa, xóa nhóm chơi và phân công thành viên',
    group: 'Cài đặt hệ thống',
  },
  {
    key: 'court:manage',
    label: 'Quản lý sân cầu',
    description: 'Thêm, sửa, xóa danh sách sân cầu lông',
    group: 'Cài đặt hệ thống',
  },
  {
    key: 'shuttlecock:manage',
    label: 'Quản lý loại cầu',
    description: 'Thêm, sửa, xóa loại quả cầu và đặt loại mặc định',
    group: 'Cài đặt hệ thống',
  },
  {
    key: 'role:manage',
    label: 'Quản lý vai trò & phân quyền',
    description: 'Tạo, sửa, xóa vai trò và cấu hình bộ quyền hạn',
    group: 'Cài đặt hệ thống',
  },
];

/** Vai trò dùng chung toàn CLB: 1 dòng bảng `roles`. */
export type TRole = Omit<Tables<'roles'>, 'color' | 'icon' | 'permissions'> & {
  color: RoleColor;
  icon: RoleIcon | null;
  permissions: PermissionKey[];
};

/** Dữ liệu tạo mới hoặc cập nhật vai trò (database tự quản lý `created_at` / `updated_at`). */
export type TRoleSave = Omit<TRole, 'created_at' | 'updated_at'> & Partial<Pick<TRole, 'created_at' | 'updated_at'>>;
