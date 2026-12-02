'use client';

import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TMemberTitle } from '@/types/member-title.type';
import { isEmpty } from 'lodash';
import SettingsTitleForm from './components/SettingsTitleForm';
import SettingsTitleRow from './components/SettingsTitleRow';
import { useTitlesPage } from './hook/use-titles-page';
import { NEW_TITLE_DRAFT, titleToDraft } from './utils/draft.util';

export default function TitlesPage() {
  const {
    titles,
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
  } = useTitlesPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Chức danh"
        count={titles.length}
        countLabel={`${titles.length} chức danh`}
        description="Chức danh của thành viên trong nhóm, kèm quyền quản lý nhóm đó."
        addLabel="Thêm chức danh"
        onAdd={openCreating}
        addHidden={creating}
        addDisabled={disabled}
      />

      <SettingsListCard
        loading={loading}
        offline={!cloudOnline}
        errorMessage={loadErrorMessage}
        emptyText='Chưa có chức danh nào. Bấm "Thêm chức danh" để bắt đầu.'
        isEmpty={isEmpty(titles)}
        createForm={
          creating && (
            <SettingsTitleForm
              title="Thêm chức danh mới"
              initial={NEW_TITLE_DRAFT}
              submitLabel="Thêm chức danh"
              disabled={disabled}
              onSubmit={handleAdd}
              onCancel={closeForm}
            />
          )
        }
      >
        {titles.map((title: TMemberTitle) =>
          editingId === title.id ? (
            <li key={title.id} className="p-2">
              <SettingsTitleForm
                title="Sửa chức danh"
                initial={titleToDraft(title)}
                submitLabel="Lưu"
                disabled={disabled}
                onSubmit={(values) => handleSaveEdit(title, values)}
                onCancel={closeForm}
              />
            </li>
          ) : (
            <SettingsTitleRow
              key={title.id}
              title={title}
              memberCount={membersUsingCount(title.id)}
              disabled={disabled}
              onEdit={() => openEditing(title.id)}
              onDelete={() => handleDelete(title)}
            />
          ),
        )}
      </SettingsListCard>
    </div>
  );
}
