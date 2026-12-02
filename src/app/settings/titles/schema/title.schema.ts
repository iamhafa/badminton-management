import { GROUP_PERMISSION_KEYS, type PermissionKey } from '@/types/permission.type';
import { ROLE_COLORS, ROLE_ICON_LABELS, type RoleColor, type RoleIcon } from '@/types/role.type';
import { z } from 'zod';

const ROLE_COLOR_KEYS = Object.keys(ROLE_COLORS) as [RoleColor, ...RoleColor[]];
const ROLE_ICON_KEYS = Object.keys(ROLE_ICON_LABELS) as [RoleIcon, ...RoleIcon[]];
const GROUP_KEYS = GROUP_PERMISSION_KEYS as [PermissionKey, ...PermissionKey[]];

/** Form Chức danh: tên cột database (`name`, `color`, `icon`), quyền chỉ gồm khóa Phạm vi nhóm. */
export const titleFormSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên chức danh'),
  color: z.enum(ROLE_COLOR_KEYS),
  icon: z.union([z.literal(''), z.enum(ROLE_ICON_KEYS)]),
  permissions: z.array(z.enum(GROUP_KEYS)),
});

export type TitleFormValues = z.infer<typeof titleFormSchema>;
