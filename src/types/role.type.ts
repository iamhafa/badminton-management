import type { Tables } from '@/libs/supabase/types/database.type';
import type { PermissionKey } from '@/types/permission.type';

/** Bảng màu preset cho badge vai trò (khớp giá trị cột `roles.color`). */
export type RoleColor = 'amber' | 'violet' | 'emerald' | 'sky' | 'rose' | 'slate';

/** Bộ icon preset cho badge vai trò (khớp giá trị cột `roles.icon`). */
export type RoleIcon =
  | 'crown'
  | 'shield'
  | 'wallet'
  | 'star'
  | 'award'
  | 'feather'
  | 'wrench'
  | 'users'
  | 'secretary'
  | 'user-shield';

export const ROLE_ICON_LABELS: Record<RoleIcon, string> = {
  crown: 'Vương miện',
  shield: 'Khiên',
  wallet: 'Ví tiền',
  star: 'Ngôi sao',
  award: 'Huy chương',
  feather: 'Lông cầu',
  wrench: 'Hậu cần',
  users: 'Quản lý',
  secretary: 'Thư ký',
  'user-shield': 'Quản trị',
};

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

/**
 * Vai trò hệ thống: 1 dòng bảng `roles`, kèm quyền từ bảng nối
 * (`select('*, role_permissions(permission_key)')`). Cột cũ `roles.permissions` bị bỏ khỏi kiểu.
 */
export type TRole = Omit<Tables<'roles'>, 'color' | 'icon' | 'permissions'> & {
  color: RoleColor;
  icon: RoleIcon | null;
  role_permissions: { permission_key: PermissionKey }[];
};

/**
 * Dữ liệu tạo mới hoặc cập nhật vai trò (database tự quản lý `created_at` / `updated_at`).
 * Không có `is_admin`: cờ vai trò hệ thống chỉ do migration đặt, ứng dụng không được ghi.
 */
export type TRoleSave = Omit<TRole, 'created_at' | 'updated_at' | 'is_admin' | 'role_permissions'> &
  Partial<Pick<TRole, 'created_at' | 'updated_at'>>;
