'use client';
import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TCourt } from '@/types/court.type';
import { isEmpty } from 'lodash';
import SettingsCourtForm from './components/SettingsCourtForm';
import SettingsCourtRow from './components/SettingsCourtRow';
import { useCourtsPage } from './hook/use-courts-page';
import { NEW_COURT_DRAFT } from './utils/draft.util';

export default function CourtsPage() {
  const {
    courts,
    cloudIsOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    editingId,
    openCreating,
    openEditing,
    closeForm,
    groupsUsing,
    handleAdd,
    handleSaveEdit,
    handleDelete,
  } = useCourtsPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Sân chơi"
        count={courts.length}
        countLabel={`${courts.length} sân`}
        description="Mỗi buổi chơi chọn 1 sân."
        addLabel="Thêm sân"
        onAdd={openCreating}
        addHidden={creating}
        addDisabled={disabled}
      />
      <SettingsListCard
        loading={loading}
        offline={!cloudIsOnline}
        errorMessage={loadErrorMessage}
        emptyText='Chưa có sân nào. Bấm "Thêm sân" để bắt đầu.'
        isEmpty={isEmpty(courts)}
        createForm={
          creating && (
            <SettingsCourtForm
              title="Thêm sân mới"
              initial={NEW_COURT_DRAFT}
              submitLabel="Thêm sân"
              disabled={disabled}
              onSubmit={handleAdd}
              onCancel={closeForm}
            />
          )
        }
      >
        {courts.map((court: TCourt) =>
          editingId === court.id ? (
            <li key={court.id} className="p-2">
              <SettingsCourtForm
                title="Sửa sân"
                initial={{ name: court.name, address: court.address }}
                submitLabel="Lưu"
                disabled={disabled}
                onSubmit={(draft) => handleSaveEdit(court, draft)}
                onCancel={closeForm}
              />
            </li>
          ) : (
            <SettingsCourtRow
              key={court.id}
              court={court}
              groups={groupsUsing(court.id)}
              disabled={disabled}
              onEdit={() => openEditing(court.id)}
              onDelete={() => handleDelete(court)}
            />
          ),
        )}
      </SettingsListCard>
    </div>
  );
}
