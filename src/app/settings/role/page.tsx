'use client';

import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TRole } from '@/types/role.type';
import { isEmpty } from 'lodash';
import SettingsRoleForm from './components/SettingsRoleForm';
import SettingsRoleRow from './components/SettingsRoleRow';
import { useRolesPage } from './hook/use-role-page';
import { NEW_ROLE_DRAFT } from './utils/draft.util';

export default function RolesPage() {
  const {
    roles,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    editingId,
    canEditRole,
    canDeleteRole,
    roleLockReason,
    openCreating,
    openEditing,
    closeForm,
    accountsUsingCount,
    handleAdd,
    handleSaveEdit,
    handleDelete,
  } = useRolesPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Phân quyền"
        count={roles.length}
        countLabel={`${roles.length} vai trò`}
        description="Quản lý vai trò hệ thống và quyền của từng vai trò. Gán vai trò cho tài khoản ở mục Tài khoản."
        addLabel="Thêm vai trò"
        onAdd={openCreating}
        addHidden={creating}
        addDisabled={disabled}
      />

      <SettingsListCard
        loading={loading}
        offline={!cloudOnline}
        errorMessage={loadErrorMessage}
        emptyText='Chưa có vai trò hệ thống nào. Bấm "Thêm vai trò" để bắt đầu phân quyền.'
        isEmpty={isEmpty(roles)}
        createForm={
          creating && (
            <SettingsRoleForm
              title="Thêm vai trò mới"
              initial={NEW_ROLE_DRAFT}
              submitLabel="Thêm vai trò"
              disabled={disabled}
              onSubmit={handleAdd}
              onCancel={closeForm}
            />
          )
        }
      >
        {roles.map((role: TRole) =>
          editingId === role.id ? (
            <li key={role.id} className="p-2">
              <SettingsRoleForm
                title="Sửa vai trò"
                initial={{
                  name: role.name,
                  description: role.description ?? '',
                  color: role.color,
                  icon: role.icon ?? '',
                  permissions: role.role_permissions.map((p) => p.permission_key),
                }}
                submitLabel="Lưu"
                disabled={disabled}
                onSubmit={(values) => handleSaveEdit(role, values)}
                onCancel={closeForm}
              />
            </li>
          ) : (
            <SettingsRoleRow
              key={role.id}
              role={role}
              accountCount={accountsUsingCount(role.id)}
              disabled={disabled}
              canEdit={canEditRole(role)}
              canDelete={canDeleteRole(role)}
              lockReason={roleLockReason(role)}
              onEdit={() => openEditing(role.id)}
              onDelete={() => handleDelete(role)}
            />
          ),
        )}
      </SettingsListCard>
    </div>
  );
}
