import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { asAccount, asGroup, asRole, asSession, defineAbilityFor } from './ability.ts';

// Năm khóa toàn hệ thống mà `AuthProvider` truyền cho Admin (test không import được `@/`).
const ADMIN_KEYS = ['group:admin', 'court:manage', 'shuttlecock:manage', 'title:manage', 'role:manage'] as const;

describe('defineAbilityFor', () => {
  it('denies anonymous users from creating, updating, or deleting any subject', () => {
    const ability = defineAbilityFor({
      userId: undefined,
      roleId: undefined,
      isAdmin: false,
      rolePermissionKeys: [],
      memberships: [],
    });

    for (const subjectName of ['Court', 'Shuttlecock', 'MemberTitle', 'Role', 'Group', 'Session'] as const) {
      assert.equal(ability.can('create', subjectName), false);
      assert.equal(ability.can('update', subjectName), false);
      assert.equal(ability.can('delete', subjectName), false);
    }

    assert.equal(ability.can('assign', 'Role'), false);
    assert.equal(ability.can('markPaid', 'Session'), false);
    assert.equal(ability.can('update', 'Account', 'role_id'), false);
    assert.equal(ability.can('update', 'Member', 'profile_id'), false);
  });

  it('grants admin only system rights and no session rights', () => {
    const ability = defineAbilityFor({
      userId: 'u-admin',
      roleId: 'r-admin',
      isAdmin: true,
      rolePermissionKeys: ADMIN_KEYS,
      memberships: [],
    });
    const adminRole = asRole({ id: 'r-admin', is_admin: true });
    const otherRole = asRole({ id: 'r-mod', is_admin: false });
    assert.equal(ability.can('manage', 'all'), false);
    assert.equal(ability.can('create', 'Group'), true);
    assert.equal(ability.can('delete', asGroup({ id: 'g1' })), true);
    assert.equal(ability.can('update', 'Member', 'profile_id'), true);
    assert.equal(ability.can('update', 'Court'), true);
    assert.equal(ability.can('update', 'Shuttlecock'), true);
    assert.equal(ability.can('update', 'MemberTitle'), true);
    assert.equal(ability.can('assign', adminRole), true);
    assert.equal(ability.can('update', otherRole), true);
    assert.equal(ability.can('delete', otherRole), true);
    assert.equal(ability.can('create', 'Session'), false);
    assert.equal(ability.can('create', asSession({ group_id: 'g1' })), false);
    assert.equal(ability.can('markPaid', asSession({ group_id: 'g1' })), false);
    assert.equal(ability.can('update', asSession({ group_id: null })), false);
    assert.equal(ability.can('update', asAccount({ id: 'u-other', roles: { is_admin: true } as never }), 'role_id'), true);
    assert.equal(ability.can('update', asAccount({ id: 'u-admin', roles: undefined }), 'role_id'), false);
    assert.equal(
      ability.relevantRuleFor('update', asAccount({ id: 'u-admin', roles: undefined }), 'role_id')?.reason,
      'Bạn không thể tự đổi vai trò của chính mình.',
    );
    assert.equal(ability.can('update', adminRole), false);
    assert.equal(ability.relevantRuleFor('update', adminRole)?.reason, 'Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');
    assert.equal(ability.can('delete', adminRole), false);
    assert.equal(ability.relevantRuleFor('delete', adminRole)?.reason, 'Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');
  });

  it('admin linked as leader gets session rights only in that group', () => {
    const ability = defineAbilityFor({
      userId: 'u-admin',
      roleId: 'r-admin',
      isAdmin: true,
      rolePermissionKeys: ADMIN_KEYS,
      memberships: [{ groupId: 'g2', titlePermissionKeys: ['group:manage', 'session:write', 'payment:mark'] }],
    });
    assert.equal(ability.can('create', asSession({ group_id: 'g2' })), true);
    assert.equal(ability.can('create', asSession({ group_id: 'g1' })), false);
  });

  it('allows non-admin with role:manage to manage other non-admin roles while enforcing role and admin guards', () => {
    const ability = defineAbilityFor({
      userId: 'u-mod',
      roleId: 'r-mod',
      isAdmin: false,
      rolePermissionKeys: ['role:manage'],
      memberships: [],
    });

    const ownRole = asRole({ id: 'r-mod', is_admin: false });
    const otherNonAdminRole = asRole({ id: 'r-helper', is_admin: false });
    const adminRole = asRole({ id: 'r-admin', is_admin: true });

    assert.equal(ability.can('create', 'Role'), true);
    assert.equal(ability.can('update', otherNonAdminRole), true);
    assert.equal(ability.can('delete', otherNonAdminRole), true);
    assert.equal(ability.can('assign', otherNonAdminRole), true);
    assert.equal(ability.can('update', asAccount({ id: 'u-other', roles: { is_admin: false } as never }), 'role_id'), true);

    assert.equal(ability.can('update', ownRole), false);
    assert.equal(
      ability.relevantRuleFor('update', ownRole)?.reason,
      'Bạn không thể sửa hoặc xóa vai trò mà chính mình đang giữ.',
    );

    assert.equal(ability.can('delete', ownRole), false);
    assert.equal(
      ability.relevantRuleFor('delete', ownRole)?.reason,
      'Bạn không thể sửa hoặc xóa vai trò mà chính mình đang giữ.',
    );

    assert.equal(ability.can('update', adminRole), false);
    assert.equal(ability.relevantRuleFor('update', adminRole)?.reason, 'Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');

    assert.equal(ability.can('delete', adminRole), false);
    assert.equal(ability.relevantRuleFor('delete', adminRole)?.reason, 'Vai trò Quản trị viên không thể chỉnh sửa hay xóa.');

    assert.equal(ability.can('assign', adminRole), false);
    assert.equal(ability.relevantRuleFor('assign', adminRole)?.reason, 'Chỉ quản trị viên mới gán được vai trò Quản trị viên.');

    assert.equal(ability.can('update', asAccount({ id: 'u-admin', roles: { is_admin: true } as never }), 'role_id'), false);
    assert.equal(ability.can('update', asAccount({ id: 'u-mod', roles: { is_admin: false } as never }), 'role_id'), false);
    assert.equal(ability.can('update', 'Member', 'profile_id'), false);
    assert.equal(ability.can('update', 'MemberTitle'), false);
  });

  it('title:manage manages titles only', () => {
    const ability = defineAbilityFor({
      userId: 'u-title',
      roleId: 'r-title',
      isAdmin: false,
      rolePermissionKeys: ['title:manage'],
      memberships: [],
    });
    assert.equal(ability.can('update', 'MemberTitle'), true);
    assert.equal(ability.can('update', 'Role'), false);
    assert.equal(ability.can('update', 'Account', 'role_id'), false);
  });

  it('group:admin alone manages every group but cannot link or operate sessions', () => {
    const ability = defineAbilityFor({
      userId: 'u-gadmin',
      roleId: 'r-gadmin',
      isAdmin: false,
      rolePermissionKeys: ['group:admin'],
      memberships: [],
    });
    assert.equal(ability.can('create', 'Group'), true);
    assert.equal(ability.can('update', asGroup({ id: 'g9' })), true);
    assert.equal(ability.can('delete', asGroup({ id: 'g9' })), true);
    assert.equal(ability.can('update', 'Member', 'profile_id'), false);
    assert.equal(ability.can('create', asSession({ group_id: 'g9' })), false);
  });

  it('group:admin with role:manage grants the link right', () => {
    const ability = defineAbilityFor({
      userId: 'u-linker',
      roleId: 'r-linker',
      isAdmin: false,
      rolePermissionKeys: ['group:admin', 'role:manage'],
      memberships: [],
    });
    assert.equal(ability.can('update', 'Member', 'profile_id'), true);
  });

  it('scopes group-level title permissions strictly to matching group_id and excludes orphaned sessions', () => {
    const ability = defineAbilityFor({
      userId: 'u-member',
      roleId: 'r-member',
      isAdmin: false,
      rolePermissionKeys: [],
      memberships: [
        { groupId: 'g1', titlePermissionKeys: ['group:manage', 'session:write'] },
        { groupId: 'g2', titlePermissionKeys: ['payment:mark'] },
      ],
    });

    assert.equal(ability.can('update', asGroup({ id: 'g1' })), true);
    assert.equal(ability.can('delete', asGroup({ id: 'g1' })), false);
    assert.equal(ability.can('create', 'Group'), false);
    assert.equal(ability.can('update', asGroup({ id: 'g2' })), false);

    assert.equal(ability.can('create', asSession({ group_id: 'g1' })), true);
    assert.equal(ability.can('markPaid', asSession({ group_id: 'g1' })), true);

    assert.equal(ability.can('create', asSession({ group_id: 'g2' })), false);
    assert.equal(ability.can('markPaid', asSession({ group_id: 'g2' })), true);

    assert.equal(ability.can('update', asSession({ group_id: null })), false);
    assert.equal(ability.can('markPaid', asSession({ group_id: null })), false);
  });

  it('ignores group-scope keys held by a system role', () => {
    const ability = defineAbilityFor({
      userId: 'u-sys',
      roleId: 'r-sys',
      isAdmin: false,
      rolePermissionKeys: ['group:manage', 'session:write', 'payment:mark'],
      memberships: [],
    });
    assert.equal(ability.can('update', asGroup({ id: 'g1' })), false);
    assert.equal(ability.can('create', asSession({ group_id: 'g1' })), false);
    assert.equal(ability.can('markPaid', asSession({ group_id: null })), false);
  });
});
