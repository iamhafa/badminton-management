'use client';
import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import type { TShuttlecock } from '@/types/shuttlecock.type';
import { SHUTTLES_PER_TUBE } from '@/utils/format.util';
import { isEmpty } from 'lodash';
import SettingsShuttlecockForm from './components/SettingsShuttlecockForm';
import SettingsShuttlecockRow from './components/SettingsShuttlecockRow';
import { useShuttlecocksPage } from './hook/use-shuttlecock-page';
import { NEW_SHUTTLECOCK_DRAFT } from './utils/draft.util';
export default function ShuttlecocksPage() {
  const {
    shuttlecocks,
    cloudOnline,
    disabled,
    loading,
    loadErrorMessage,
    creating,
    editingId,
    openCreating,
    openEditing,
    closeForm,
    handleAdd,
    handleSaveEdit,
    handleDelete,
    handleSetDefault,
  } = useShuttlecocksPage();

  return (
    <div className="flex flex-col gap-3">
      <SettingsPageHeader
        title="Quả cầu"
        count={shuttlecocks.length}
        countLabel={`${shuttlecocks.length} loại cầu`}
        description={`Mỗi ống ${SHUTTLES_PER_TUBE} quả. Giá ở đây là giá đề xuất, khi tính tiền vẫn sửa được.`}
        addLabel="Thêm loại cầu"
        onAdd={openCreating}
        addHidden={creating}
        addDisabled={disabled}
      />
      <SettingsListCard
        loading={loading}
        offline={!cloudOnline}
        errorMessage={loadErrorMessage}
        emptyText='Chưa có loại cầu nào. Bấm "Thêm loại cầu" để bắt đầu.'
        isEmpty={isEmpty(shuttlecocks)}
        createForm={
          creating && (
            <SettingsShuttlecockForm
              title="Thêm loại cầu mới"
              initial={NEW_SHUTTLECOCK_DRAFT}
              submitLabel="Thêm loại cầu"
              disabled={disabled}
              onSubmit={handleAdd}
              onCancel={closeForm}
            />
          )
        }
      >
        {shuttlecocks.map((shuttlecock: TShuttlecock) =>
          editingId === shuttlecock.id ? (
            <li key={shuttlecock.id} className="p-2">
              <SettingsShuttlecockForm
                title="Sửa loại cầu"
                initial={{ name: shuttlecock.name, tube_price: shuttlecock.tube_price }}
                submitLabel="Lưu"
                disabled={disabled}
                onSubmit={(draft) => handleSaveEdit(shuttlecock, draft)}
                onCancel={closeForm}
              />
            </li>
          ) : (
            <SettingsShuttlecockRow
              key={shuttlecock.id}
              shuttlecock={shuttlecock}
              disabled={disabled}
              onSetDefault={() => handleSetDefault(shuttlecock)}
              onEdit={() => openEditing(shuttlecock.id)}
              onDelete={() => handleDelete(shuttlecock)}
            />
          ),
        )}
      </SettingsListCard>
    </div>
  );
}
