import type { TMember } from '@/types/player.type';
import type { TProfile } from '@/types/profile.type';

/**
 * Danh mục quyền hạn, nguồn sự thật duy nhất ở phía code (database không có bảng `permissions`).
 * `scope = 'group'` chỉ gán cho Chức danh; `scope = 'global'` chỉ gán cho Vai trò hệ thống.
 * Khi thêm/sửa khóa: cập nhật thêm hai `check` của `title_permissions`/`role_permissions`.
 */
export const PERMISSION_CATALOG = [
  {
    key: 'group:manage',
    label: 'Quản lý nhóm & thành viên',
    description: 'Sửa thông tin nhóm, thêm/sửa/xóa thành viên và gán chức danh trong nhóm (không xóa nhóm)',
    scope: 'group',
  },
  {
    key: 'session:write',
    label: 'Tạo & quản lý buổi chơi',
    description: 'Tính tiền, lưu buổi chơi mới và xóa buổi chơi',
    scope: 'group',
  },
  {
    key: 'payment:mark',
    label: 'Đánh dấu thanh toán',
    description: 'Xác nhận hoặc bỏ đánh dấu đã chuyển tiền của người chơi',
    scope: 'group',
  },
  {
    key: 'group:admin',
    label: 'Quản trị nhóm chơi',
    description: 'Tạo, xóa, sửa mọi nhóm và thành viên. Đi kèm "Quản lý phân quyền" thì liên kết được tài khoản với thành viên',
    scope: 'global',
  },
  {
    key: 'court:manage',
    label: 'Quản lý sân cầu',
    description: 'Thêm, sửa, xóa sân cầu lông',
    scope: 'global',
  },
  {
    key: 'shuttlecock:manage',
    label: 'Quản lý loại cầu',
    description: 'Thêm, sửa, xóa loại cầu và đặt loại mặc định',
    scope: 'global',
  },
  {
    key: 'title:manage',
    label: 'Quản lý chức danh',
    description: 'Thêm, sửa, xóa chức danh và quyền trong nhóm của chức danh',
    scope: 'global',
  },
  {
    key: 'role:manage',
    label: 'Quản lý phân quyền',
    description: 'Quản lý vai trò, quyền của vai trò và vai trò của tài khoản',
    scope: 'global',
  },
] as const;

/** Mã quyền hạn, suy ra từ `PERMISSION_CATALOG`. */
export type PermissionKey = (typeof PERMISSION_CATALOG)[number]['key'];

/** Phạm vi quyền, suy ra từ `PERMISSION_CATALOG`. */
export type PermissionScope = (typeof PERMISSION_CATALOG)[number]['scope'];

/** Mọi khóa quyền. */
export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.map((p) => p.key);

/** Các khóa Phạm vi nhóm (gán được cho Chức danh). */
export const GROUP_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.filter((p) => p.scope === 'group').map((p) => p.key);
/** Các khóa toàn hệ thống (gán được cho Vai trò hệ thống). Vai trò Quản trị viên luôn có đủ. */
export const GLOBAL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_CATALOG.filter((p) => p.scope === 'global').map((p) => p.key);

/** Liên kết tài khoản với thành viên của một nhóm (`members.profile_id`). */
export type TMembership = {
  group_id: string;
  member: TMember;
  profile: TProfile;
};
