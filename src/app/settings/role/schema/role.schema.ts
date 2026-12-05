import { PERMISSION_CATALOG, type PermissionKey } from '@/types/permission.type';
import { ROLE_COLORS, ROLE_ICON_LABELS, type RoleColor, type RoleIcon } from '@/types/role.type';
import { z } from 'zod';

const ROLE_COLOR_KEYS = Object.keys(ROLE_COLORS) as [RoleColor, ...RoleColor[]];
const ROLE_ICON_KEYS = Object.keys(ROLE_ICON_LABELS) as [RoleIcon, ...RoleIcon[]];
const PERMISSION_KEYS = PERMISSION_CATALOG.map((item) => item.key) as [PermissionKey, ...PermissionKey[]];

/** Form Vai trò hệ thống: `permissions` là danh sách khóa quyền (ghi vào bảng nối `role_permissions`). */
export const roleFormSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên vai trò'),
  description: z.string().trim().optional(),
  color: z.enum(ROLE_COLOR_KEYS),
  icon: z.union([z.literal(''), z.enum(ROLE_ICON_KEYS)]),
  permissions: z.array(z.enum(PERMISSION_KEYS)),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;
