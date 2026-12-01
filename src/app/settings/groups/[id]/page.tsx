'use client';

import LoadingState from '@/components/common/LoadingState';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatVND } from '@/utils/format.util';
import { ArrowLeft, MapPin, Pencil, Trash2, Users, Venus } from 'lucide-react';
import Link from 'next/link';
import SettingsGroupForm from '../components/SettingsGroupForm';
import SettingsGroupRosterManager from '../components/SettingsGroupRosterManager';
import { useGroupDetailPage } from '../hook/use-group-detail-page';

export default function GroupDetailPage() {
  const {
    group,
    courts,
    roles,
    sessions,
    cloudOnline,
    disabled,
    loading,
    isEditing,
    setIsEditing,
    courtName,
    handleUpdate,
    handleDelete,
    handleSaveMembers,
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
          <Link href="/settings/groups" className={buttonVariants({ variant: 'outline', size: 'sm', className: 'mt-2 gap-1.5' })}>
            <ArrowLeft className="size-3.5" /> Quay lại danh sách nhóm
          </Link>
        </CardContent>
      </Card>
    );
  }

  const maleCount: number = group.members.filter((m) => m.gender === 'MALE').length;
  const femaleCount: number = group.members.length - maleCount;
  const sessionCount: number = sessions.filter((s) => s.group_id === group.id).length;
  const defaultCourt = courtName(group.default_court_id);

  return (
    <div className="flex flex-col gap-4">
      {/* Top back navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/settings/groups"
          className={buttonVariants({
            variant: 'ghost',
            size: 'sm',
            className: 'gap-1.5 text-xs text-muted-foreground hover:text-foreground',
          })}
        >
          <ArrowLeft className="size-3.5" />
          Danh sách nhóm
        </Link>
        {!cloudOnline && <span className="text-xs text-destructive">Chưa kết nối Cloud nên không thể chỉnh sửa.</span>}
      </div>

      {/* Card 1: Thông tin nhóm & Thiết lập */}
      <Card size="sm">
        <CardHeader className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg">{group.name}</CardTitle>
            {!isEditing && (
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing(true)}
                  disabled={disabled}
                  className="h-10 gap-1.5 px-2.5 text-xs sm:h-7 sm:px-2"
                >
                  <Pencil className="size-3.5 sm:size-3" aria-hidden /> Sửa thông tin
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Xóa nhóm"
                  title="Xóa nhóm"
                  onClick={handleDelete}
                  disabled={disabled}
                  className="size-10 text-muted-foreground hover:text-destructive sm:size-7"
                >
                  <Trash2 className="size-4 sm:size-3.5" aria-hidden />
                </Button>
              </div>
            )}
          </div>

          <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1 shrink-0">
              <Users className="size-3.5 text-emerald-600" />
              {group.members.length} người ({maleCount} nam, {femaleCount} nữ)
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-[#be185d] font-medium">
              <Venus className="size-3.5" />
              Trần nữ {formatVND(group.female_cap)}
            </span>
            <span className="inline-flex items-start gap-1 text-gray-700">
              <MapPin className="size-3.5 shrink-0 text-gray-500 mt-0.5" />
              <span className="wrap-break-word">{defaultCourt ?? 'Chưa chọn sân hay chơi'}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-gray-500">{sessionCount} buổi đã lưu</span>
          </CardDescription>
        </CardHeader>

        {isEditing && (
          <CardContent className="border-t pt-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
              <SettingsGroupForm
                initial={{
                  name: group.name,
                  female_cap: group.female_cap,
                  default_court_id: group.default_court_id ?? '',
                }}
                courts={courts}
                submitLabel="Lưu thay đổi"
                disabled={disabled}
                onSubmit={handleUpdate}
                onCancel={() => setIsEditing(false)}
              />
            </div>
          </CardContent>
        )}
      </Card>

      {/* Card 2: Quản lý thành viên nhóm */}
      <SettingsGroupRosterManager
        title={`Thành viên nhóm "${group.name}"`}
        roster={group.members}
        roles={roles}
        loading={false}
        cloudOnline={cloudOnline}
        onSave={handleSaveMembers}
      />
    </div>
  );
}
