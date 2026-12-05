import type { TGroup } from '@/types/group.type';
import type { PermissionKey } from '@/types/permission.type';
import type { TProfileWithRole } from '@/types/profile.type';
import type { TRole } from '@/types/role.type';
import type { TSession } from '@/types/session.type';
import {
  AbilityBuilder,
  createMongoAbility,
  subject,
  type ForcedSubject,
  type MongoAbility,
  type RawRuleOf,
} from '@casl/ability';

/** Một nhóm cụ thể. Điều kiện theo `id`. Tạo bằng `asGroup(group)`. */
type GroupSubject = Pick<TGroup, 'id'> & ForcedSubject<'Group'>;
/** Một buổi chơi cụ thể. Điều kiện theo `group_id`. Tạo bằng `asSession(session)`. */
type SessionSubject = Pick<TSession, 'group_id'> & ForcedSubject<'Session'>;
/** Một vai trò hệ thống cụ thể. Điều kiện theo `is_admin`. Tạo bằng `asRole(role)`. */
type RoleSubject = Pick<TRole, 'id' | 'is_admin'> & ForcedSubject<'Role'>;
/** Một tài khoản cụ thể. `is_admin`: tài khoản đang giữ vai trò Quản trị viên. Tạo bằng `asAccount(profile)`. */
type AccountSubject = { id: string; is_admin: boolean } & ForcedSubject<'Account'>;

/**
 * Các cặp (hành động, thực thể) hợp lệ. Cặp không có ở đây (vd `markPaid` trên `Court`) không biên dịch được.
 * `manage` và `all` là từ khóa của CASL: mọi hành động, mọi thực thể.
 * - `markPaid`: đánh dấu thanh toán của người chơi trong buổi.
 * - `assign`: gán vai trò này cho một tài khoản.
 * - `Account` có trường `role_id` (đổi vai trò); `Member` có trường `profile_id` (liên kết tài khoản).
 */
export type AppAbilities =
  | ['manage', 'all']
  | ['manage' | 'create' | 'update' | 'delete', 'Court' | 'Shuttlecock' | 'MemberTitle']
  | ['manage' | 'create' | 'update' | 'delete' | 'assign', 'Role' | RoleSubject]
  | ['manage' | 'update', 'Account' | AccountSubject]
  | ['manage' | 'update', 'Member']
  | ['manage' | 'create' | 'update' | 'delete', 'Group' | GroupSubject]
  | ['manage' | 'create' | 'update' | 'delete' | 'markPaid', 'Session' | SessionSubject];

export type AppAbility = MongoAbility<AppAbilities>;

/** Gắn loại `Group` cho một nhóm để kiểm tra quyền trên đúng nhóm đó. Chỉ chép trường cần, không sửa object gốc. */
export const asGroup = (group: Pick<TGroup, 'id'>): GroupSubject => {
  return subject('Group', {
    id: group.id,
  });
};

/** Gắn loại `Session` cho một buổi (hoặc buổi sắp tạo trong một nhóm). Chỉ chép trường cần, không sửa object gốc. */
export const asSession = (session: Pick<TSession, 'group_id'>): SessionSubject => {
  return subject('Session', {
    group_id: session.group_id,
  });
};

/** Gắn loại `Role` cho một vai trò hệ thống. Chỉ chép trường cần, không sửa object gốc. */
export const asRole = (role: Pick<TRole, 'id' | 'is_admin'>): RoleSubject => {
  return subject('Role', {
    id: role.id,
    is_admin: role.is_admin,
  });
};

/** Gắn loại `Account` cho một tài khoản. Chỉ chép trường cần, không sửa object gốc. */
export const asAccount = (profile: Pick<TProfileWithRole, 'id' | 'roles'>): AccountSubject => {
  return subject('Account', {
    id: profile.id,
    is_admin: Boolean(profile.roles?.is_admin),
  });
};

interface AbilityInput {
  /** Tài khoản đang đăng nhập, `undefined` khi chưa đăng nhập. */
  userId?: string;
  /** Vai trò hệ thống đang gán cho tài khoản, `undefined` khi chưa đăng nhập hoặc chưa có hồ sơ. */
  roleId?: string;
  isAdmin: boolean;
  /** Quyền (mọi phạm vi) của Vai trò hệ thống đang gán cho tài khoản. */
  rolePermissionKeys: readonly PermissionKey[];
  /** Mỗi nhóm mà tài khoản có Liên kết, cùng các quyền Phạm vi nhóm của Chức danh trong nhóm đó. */
  memberships: readonly {
    groupId: string;
    titlePermissionKeys: readonly PermissionKey[];
  }[];
}

/** CASL Ability của tài khoản, dựng từ `defineRulesFor`. */
export function defineAbilityFor(input: AbilityInput): AppAbility {
  return createMongoAbility<AppAbility>(defineRulesFor(input));
}

/**
 * Quy tắc CASL từ Vai trò hệ thống và các Liên kết thành viên của tài khoản (phần "phân phối quyền").
 * Mỗi khóa quyền của `PERMISSION_CATALOG` được dịch sang quy tắc trên thực thể tại đây, và phải khớp RLS cùng các trigger chốt chặn.
 * Quy tắc `cannot` luôn đứng sau `can` cùng cặp (CASL ưu tiên quy tắc khai báo sau) và mang lý do (`because`) để hiện ra giao diện.
 * Khi viết test, kiểm tra kết quả `ability.can(...)` theo từng tình huống, không so sánh mảng quy tắc.
 */
function defineRulesFor({ userId, roleId, isAdmin, rolePermissionKeys, memberships }: AbilityInput): RawRuleOf<AppAbility>[] {
  const { can, cannot, rules } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (isAdmin) {
    can('manage', 'all');
  } else {
    defineNonAdminRules(can, cannot, rolePermissionKeys, memberships);
  }

  // `guard_role_lock`: vai trò Quản trị viên bất biến với mọi người; người thường không tự sửa/xóa vai trò mình giữ.
  cannot(['update', 'delete'], 'Role', { is_admin: true }).because('Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');
  if (!isAdmin && roleId) {
    cannot(['update', 'delete'], 'Role', { id: roleId }).because('Bạn không thể sửa hoặc xóa vai trò mà chính mình đang giữ.');
  }

  // `guard_profile_role_change`: không ai tự đổi vai trò của mình, kể cả Admin.
  if (userId) {
    cannot('update', 'Account', ['role_id'], { id: userId }).because('Bạn không thể tự đổi vai trò của chính mình.');
  }

  return rules;
}

function defineNonAdminRules(
  can: AbilityBuilder<AppAbility>['can'],
  cannot: AbilityBuilder<AppAbility>['cannot'],
  rolePermissionKeys: AbilityInput['rolePermissionKeys'],
  memberships: AbilityInput['memberships'],
): void {
  const roleKeys: ReadonlySet<PermissionKey> = new Set(rolePermissionKeys);

  // Quyền toàn hệ thống: chỉ đến từ Vai trò hệ thống.
  if (roleKeys.has('court:manage')) can('manage', 'Court');
  if (roleKeys.has('shuttlecock:manage')) can('manage', 'Shuttlecock');
  if (roleKeys.has('role:manage')) {
    can('manage', ['Role', 'MemberTitle']);
    can('update', 'Account', ['role_id']);
    // `guard_profile_role_change`: chỉ Admin gán hoặc gỡ vai trò Quản trị viên.
    cannot('assign', 'Role', { is_admin: true }).because('Chỉ quản trị viên mới gán được vai trò Quản trị viên.');
    cannot('update', 'Account', ['role_id'], { is_admin: true }).because(
      'Chỉ quản trị viên mới đổi được vai trò của quản trị viên.',
    );
  }
  // Liên kết tài khoản với thành viên (`members.profile_id`) chỉ Admin (`guard_member_profile_link`):
  // không có quy tắc `update Member` nào ngoài `manage all`.

  /**
   * Nhóm áp dụng một quyền Phạm vi nhóm: `undefined` là mọi nhóm (quyền đến từ Vai trò hệ thống),
   * mảng là các nhóm đã liên kết có Chức danh mang quyền đó (rỗng thì không có quyền).
   */
  function groupIdsWith(key: PermissionKey): string[] | undefined {
    if (roleKeys.has(key)) return undefined;

    const membershipsWithKey = memberships.filter((membership) => membership.titlePermissionKeys.includes(key));
    const groupIds: string[] = membershipsWithKey.map((membership) => membership.groupId);
    return groupIds;
  }

  // Tạo nhóm chỉ Admin (`manage all`), nên ở đây chỉ sửa/xóa.
  const managedGroupIds = groupIdsWith('group:manage');
  if (!managedGroupIds) can(['update', 'delete'], 'Group');
  else if (managedGroupIds.length > 0) can(['update', 'delete'], 'Group', { id: { $in: managedGroupIds } });

  // `manage` bao gồm cả `markPaid`: ai ghi được buổi chơi thì cũng đánh dấu thanh toán được.
  const writableGroupIds = groupIdsWith('session:write');
  if (!writableGroupIds) can('manage', 'Session');
  else if (writableGroupIds.length > 0) can('manage', 'Session', { group_id: { $in: writableGroupIds } });

  const payableGroupIds = groupIdsWith('payment:mark');
  if (!payableGroupIds) can('markPaid', 'Session');
  else if (payableGroupIds.length > 0) can('markPaid', 'Session', { group_id: { $in: payableGroupIds } });
}
