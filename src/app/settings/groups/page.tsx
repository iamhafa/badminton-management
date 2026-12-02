'use client';

import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TGroup } from '@/types/group.type';
import { isEmpty } from 'lodash';
import Link from 'next/link';
import SettingsGroupForm from './components/SettingsGroupForm';
import SettingsGroupRow from './components/SettingsGroupRow';
import { useGroupsPage } from './hook/use-group-page';
import { NEW_GROUP_DRAFT } from './utils/draft.util';

export default function GroupsPage() {
  const {
    groups,
    courts,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    canCreateGroup,
    canManageGroup,
    openCreating,
    closeForm,
    courtName,
    sessionCountOf,
    handleCreate,
    handleDelete,
  } = useGroupsPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Nhóm chơi"
        count={groups.length}
        countLabel={`${groups.length} nhóm`}
        description="Bấm vào nhóm để xem thành viên và thiết lập riêng."
        addLabel="Tạo nhóm"
        onAdd={openCreating}
        addHidden={creating || !canCreateGroup}
        addDisabled={disabled}
      />
      {isEmpty(courts) && !loading && (
        <p className="text-xs text-muted-foreground">
          Chưa có sân nào.{' '}
          <Link href="/settings/courts" className="font-semibold text-[#059669] underline">
            Thêm sân
          </Link>{' '}
          để chọn sân hay chơi cho nhóm.
        </p>
      )}
      <SettingsListCard
        loading={loading}
        offline={!cloudOnline}
        errorMessage={loadErrorMessage}
        emptyText={canCreateGroup ? 'Chưa có nhóm nào. Bấm "Tạo nhóm" để bắt đầu.' : 'Chưa có nhóm nào.'}
        isEmpty={isEmpty(groups)}
        createForm={
          creating &&
          canCreateGroup && (
            <SettingsGroupForm
              title="Tạo nhóm mới"
              initial={NEW_GROUP_DRAFT}
              courts={courts}
              submitLabel="Tạo nhóm"
              disabled={disabled}
              onSubmit={handleCreate}
              onCancel={closeForm}
            />
          )
        }
      >
        {groups.map((group: TGroup) => (
          <SettingsGroupRow
            key={group.id}
            group={group}
            courtName={courtName(group.default_court_id)}
            sessionCount={sessionCountOf(group.id)}
            disabled={disabled}
            canManage={canManageGroup(group.id)}
            onDelete={() => handleDelete(group)}
          />
        ))}
      </SettingsListCard>
    </div>
  );
}
