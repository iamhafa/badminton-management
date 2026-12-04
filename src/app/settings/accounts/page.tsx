'use client';
import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TProfileWithRole } from '@/types/profile.type';
import { isEmpty } from 'lodash';
import { Fragment } from 'react';
import SettingsAccountLinkForm from './components/SettingsAccountLinkForm';
import SettingsAccountRoleForm from './components/SettingsAccountRoleForm';
import SettingsAccountRow from './components/SettingsAccountRow';
import { useAccountsPage } from './hook/use-account-page';

export default function AccountsPage() {
  const {
    profiles,
    assignableRoles,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    currentUserId,
    editingId,
    openEditing,
    linkingId,
    openLinking,
    closeForm,
    lockReason,
    handleSaveRole,
    canLinkMembers,
    groups,
    membershipsByProfile,
    unlinkedMembersOf,
    handleLink,
    handleUnlink,
  } = useAccountsPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Tài khoản"
        count={profiles.length}
        countLabel={`${profiles.length} tài khoản`}
        description="Vai trò đăng nhập quyết định quyền thao tác trong ứng dụng."
      />
      <SettingsListCard
        loading={loading}
        offline={!cloudOnline}
        errorMessage={loadErrorMessage}
        emptyText="Chưa có tài khoản nào."
        isEmpty={isEmpty(profiles)}
      >
        {profiles.map((profile: TProfileWithRole) =>
          editingId === profile.id ? (
            <li key={profile.id} className="p-2">
              <SettingsAccountRoleForm
                email={profile.email}
                initialRoleId={profile.role_id}
                roles={assignableRoles}
                disabled={disabled}
                onSubmit={(roleId) => handleSaveRole(profile, roleId)}
                onCancel={closeForm}
              />
            </li>
          ) : (
            <Fragment key={profile.id}>
              <SettingsAccountRow
                profile={profile}
                isSelf={profile.id === currentUserId}
                lockReason={lockReason(profile)}
                disabled={disabled}
                onEdit={() => openEditing(profile.id)}
                canLinkMembers={canLinkMembers}
                groups={groups}
                memberships={membershipsByProfile.get(profile.id) ?? []}
                onLink={() => openLinking(profile.id)}
                onUnlink={(memberId: string) => handleUnlink(profile, memberId)}
              />
              {canLinkMembers && linkingId === profile.id && (
                <li className="p-2">
                  <SettingsAccountLinkForm
                    email={profile.email}
                    groups={groups}
                    unlinkedMembersOf={unlinkedMembersOf}
                    disabled={disabled}
                    onSubmit={(groupId: string, memberId: string) => handleLink(profile, groupId, memberId)}
                    onCancel={closeForm}
                  />
                </li>
              )}
            </Fragment>
          ),
        )}
      </SettingsListCard>
      <p className="text-xs text-muted-foreground">
        Tài khoản mới được tạo trong Supabase (Authentication › Users). Sau đó đổi vai trò tại đây. Vai trò đăng nhập khác với huy
        hiệu của thành viên trong nhóm.
      </p>
    </div>
  );
}
