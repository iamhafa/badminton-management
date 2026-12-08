'use client';

import LoadingState from '@/components/common/LoadingState';
import SettingsListCard from '@/components/settings/SettingsListCard';
import SettingsPageHeader from '@/components/settings/SettingsPageHeader';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { TMember } from '@/types/player.type';
import { isEmpty } from 'lodash';
import { ArrowLeft, Users } from 'lucide-react';
import Link from 'next/link';
import SettingsGroupDetailHeader from '../components/SettingsGroupDetailHeader';
import SettingsGroupForm from '../components/SettingsGroupForm';
import SettingsGroupMemberForm from '../components/SettingsGroupMemberForm';
import SettingsGroupMemberRow from '../components/SettingsGroupMemberRow';
import { useGroupDetailPage } from '../hook/use-group-detail-page';
import { EMPTY_MEMBER } from '../utils/draft.util';

export default function GroupDetailPage() {
  const {
    group,
    members,
    courts,
    titles,
    titlesById,
    titleHoldersSummary,
    linkedEmailByMemberId,
    sessionCount,
    canManage,
    canDelete,
    canDeleteMember,
    canEditMemberTitle,
    cloudOnline,
    disabled,
    saving,
    loading,
    memberError,
    editingGroup,
    addingMember,
    editingMemberId,
    openEditGroup,
    openAddMember,
    openEditMember,
    closeForm,
    courtName,
    handleUpdate,
    handleDelete,
    handleAddMember,
    handleSaveMember,
    handleDeleteMember,
  } = useGroupDetailPage();

  if (loading) {
    return <LoadingState />;
  }

  if (!group) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Users className="size-6 text-muted-foreground" />
          </div>
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-gray-800">Không tìm thấy nhóm này</p>
            <p className="text-xs text-muted-foreground">Nhóm có thể đã bị xóa hoặc liên kết không chính xác.</p>
          </div>
          <Link href="/settings/group" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-2 gap-1.5' })}>
            <ArrowLeft className="size-3.5" /> Quay lại danh sách nhóm
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/settings/group"
        className={buttonVariants({
          variant: 'ghost',
          size: 'sm',
          className: '-ml-2 gap-1.5 self-start text-xs text-muted-foreground hover:text-foreground',
        })}
      >
        <ArrowLeft className="size-3.5" />
        Danh sách nhóm
      </Link>

      <SettingsGroupDetailHeader
        group={group}
        courtName={courtName(group.default_court_id)}
        sessionCount={sessionCount}
        disabled={disabled}
        canManage={canManage}
        canDelete={canDelete}
        onEdit={openEditGroup}
        onDelete={handleDelete}
      />

      {editingGroup && (
        <SettingsGroupForm
          title="Sửa thông tin nhóm"
          initial={{
            name: group.name,
            female_cap: group.female_cap,
            default_court_id: group.default_court_id ?? '',
          }}
          courts={courts}
          submitLabel="Lưu thay đổi"
          disabled={!cloudOnline}
          onSubmit={handleUpdate}
          onCancel={closeForm}
        />
      )}

      <div className="mt-3 flex flex-col gap-3">
        <SettingsPageHeader
          title="Thành viên"
          count={members.length}
          countLabel={`${members.length} thành viên`}
          description={titleHoldersSummary}
          addLabel="Thêm thành viên"
          onAdd={openAddMember}
          addHidden={addingMember || !canManage}
          addDisabled={disabled}
        />

        <SettingsListCard
          loading={false}
          offline={!cloudOnline}
          errorMessage={memberError}
          emptyText="Chưa có thành viên nào."
          isEmpty={isEmpty(members)}
          createForm={
            addingMember && (
              <SettingsGroupMemberForm
                title="Thêm thành viên"
                initial={EMPTY_MEMBER}
                titles={titles}
                submitLabel="Thêm"
                disabled={!cloudOnline}
                submitting={saving}
                keepOpenOnSuccess
                onSubmit={handleAddMember}
                onCancel={closeForm}
              />
            )
          }
        >
          {members.map((member: TMember, index: number) =>
            editingMemberId === member.id ? (
              <li key={member.id} className="p-2">
                <SettingsGroupMemberForm
                  title="Sửa thành viên"
                  initial={{ name: member.name, gender: member.gender, title_id: member.title_id ?? '' }}
                  titles={titles}
                  submitLabel="Lưu"
                  disabled={!cloudOnline}
                  submitting={saving}
                  titleDisabled={!canEditMemberTitle(member)}
                  onSubmit={(values) => handleSaveMember(member.id, values)}
                  onCancel={closeForm}
                />
              </li>
            ) : (
              <SettingsGroupMemberRow
                key={member.id}
                index={index + 1}
                member={member}
                title={member.title_id ? titlesById.get(member.title_id) : undefined}
                linkedEmail={linkedEmailByMemberId.get(member.id)}
                disabled={disabled}
                canManage={canManage}
                canDelete={canDeleteMember(member)}
                onEdit={() => openEditMember(member.id)}
                onDelete={() => handleDeleteMember(member)}
              />
            ),
          )}
        </SettingsListCard>
      </div>
    </div>
  );
}
