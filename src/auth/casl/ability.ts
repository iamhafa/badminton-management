import type { PermissionKey } from '@/types/role.type';
import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability';

export type AppActions = PermissionKey;
export const AppSubjects: string = 'App';
export type AppAbility = MongoAbility<[AppActions, typeof AppSubjects]>;

/** Tạo CASL Ability từ danh sách `permissions` của vai trò hiện tại. */
export function buildAbilityForPermissions(permissions: readonly PermissionKey[]): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  for (const permission of permissions) {
    can(permission, AppSubjects);
  }

  return build();
}
