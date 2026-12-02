import { ALL_PERMISSION_KEYS, type PermissionKey } from '@/types/permission.type';
import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';

export type AppActions = PermissionKey;
export const AppSubjects = 'App' as const;
export const GroupSubject = 'Group' as const;

export type GroupSubjectObject = { __caslSubjectType__: typeof GroupSubject; id: string };
export type AppAbility = MongoAbility<[AppActions, typeof AppSubjects] | [AppActions, GroupSubjectObject]>;

export interface AbilityInput {
  isAdmin: boolean;
  /** Quyền (mọi phạm vi) của Vai trò hệ thống đang gán cho tài khoản. */
  rolePermissionKeys: readonly PermissionKey[];
  /** Mỗi nhóm mà tài khoản có Liên kết, cùng các quyền Phạm vi nhóm của Chức danh trong nhóm đó. */
  memberships: readonly { groupId: string; titlePermissionKeys: readonly PermissionKey[] }[];
}

/** Tạo CASL Ability từ Vai trò hệ thống và các Liên kết thành viên của tài khoản. */
export function buildAbility({ isAdmin, rolePermissionKeys, memberships }: AbilityInput): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (isAdmin) {
    can(ALL_PERMISSION_KEYS, AppSubjects);
    can(ALL_PERMISSION_KEYS, GroupSubject);
    return build();
  }

  for (const key of rolePermissionKeys) {
    can(key, AppSubjects);
    can(key, GroupSubject);
  }

  for (const { groupId, titlePermissionKeys } of memberships) {
    for (const key of titlePermissionKeys) {
      can(key, GroupSubject, { id: groupId });
    }
  }

  return build();
}
