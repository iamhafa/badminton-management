'use client';

import LoadingState from '@/components/common/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { TRole } from '@/types/role.type';
import { Plus } from 'lucide-react';
import SettingsRoleCard from './components/SettingsRoleCard';
import SettingsRoleForm from './components/SettingsRoleForm';
import { useRolesPage } from './hooks/use-roles-page';
import type { RoleFormValues } from './schemas/role.schema';

const NEW_ROLE_DRAFT: RoleFormValues = {
  name: '',
  description: '',
  color: 'slate',
  icon: '',
  permissions: [],
};

export default function RolesManager() {
  const {
    roles,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    editingId,
    openCreating,
    openEditing,
    closeForm,
    membersUsingCount,
    handleAdd,
    handleSaveEdit,
    handleDelete,
  } = useRolesPage();

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Vai trò &amp; phân quyền</CardTitle>
          <CardDescription>
            Danh sách vai trò dùng chung toàn CLB. Gắn vai trò cho thành viên trong từng nhóm để hiển thị huy hiệu và quản lý
            quyền hạn.
          </CardDescription>
          {!creating && (
            <CardAction>
              <Button size="sm" onClick={openCreating} disabled={disabled}>
                <Plus /> Thêm vai trò
              </Button>
            </CardAction>
          )}
        </CardHeader>

        <CardContent className="flex flex-col gap-3 empty:hidden">
          {!cloudOnline && <p className="text-xs text-destructive">Chưa kết nối Cloud nên không thể chỉnh sửa.</p>}
          {loadErrorMessage && <p className="text-xs text-destructive">{loadErrorMessage}</p>}
          {creating && (
            <SettingsRoleForm
              initial={NEW_ROLE_DRAFT}
              submitLabel="Thêm vai trò"
              disabled={disabled}
              onSubmit={handleAdd}
              onCancel={closeForm}
            />
          )}
          {loading ? (
            <LoadingState />
          ) : roles.length === 0 && !creating ? (
            <p className="text-muted-foreground">Chưa có vai trò nào. Bấm "Thêm vai trò" để bắt đầu.</p>
          ) : null}
        </CardContent>
      </Card>

      {/* Danh sách vai trò: gom trong 1 card, các vai trò ngăn bằng đường kẻ */}
      {roles.length > 0 && (
        <Card size="sm">
          <CardContent>
            <ul className="divide-y">
              {roles.map((role: TRole) => {
                if (editingId === role.id) {
                  return (
                    <li key={role.id} className="py-3 first:pt-0 last:pb-0">
                      <SettingsRoleForm
                        initial={{
                          name: role.name,
                          description: role.description ?? '',
                          color: role.color,
                          icon: role.icon ?? '',
                          permissions: role.permissions,
                        }}
                        submitLabel="Lưu"
                        disabled={disabled}
                        onSubmit={(values) => handleSaveEdit(role, values)}
                        onCancel={closeForm}
                      />
                    </li>
                  );
                }

                return (
                  <li key={role.id} className="py-3 first:pt-0 last:pb-0">
                    <SettingsRoleCard
                      role={role}
                      memberCount={membersUsingCount(role.id)}
                      disabled={disabled}
                      onEdit={() => openEditing(role.id)}
                      onDelete={() => handleDelete(role)}
                    />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
