'use client';

import { FieldError } from '@/components/form/FieldError';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { TGroup } from '@/types/group.type';
import type { TMember } from '@/types/player.type';
import { isEmpty } from 'lodash';
import { useId, useState, type ChangeEvent, type SubmitEventHandler } from 'react';

interface SettingsAccountLinkFormProps {
  /** Email của tài khoản đang liên kết (dùng trong tiêu đề). */
  email: string;
  groups: TGroup[];
  /** Thành viên chưa liên kết của một nhóm. */
  unlinkedMembersOf: (groupId: string) => TMember[];
  disabled?: boolean;
  /** Trả về thông báo lỗi để hiện dưới ô chọn, hoặc null nếu liên kết thành công. */
  onSubmit: (groupId: string, memberId: string) => Promise<string | null>;
  onCancel: () => void;
}

/** Form liên kết tài khoản với một thành viên chưa có liên kết trong một nhóm, mở inline dưới dòng tài khoản. Cần `group:admin` và `role:manage`. */
export default function SettingsAccountLinkForm({
  email,
  groups,
  unlinkedMembersOf,
  disabled,
  onSubmit,
  onCancel,
}: SettingsAccountLinkFormProps) {
  const uid: string = useId();
  const [groupId, setGroupId] = useState<string>('');
  const [memberId, setMemberId] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const members: TMember[] = groupId ? unlinkedMembersOf(groupId) : [];

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!groupId || !memberId) return;
    setSubmitting(true);
    setError(undefined);
    const message: string | null = await onSubmit(groupId, memberId);
    if (message) setError(message);
    setSubmitting(false);
  };

  return (
    <SettingsInlineForm
      title={`Liên kết ${email} với thành viên`}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      submitLabel="Liên kết"
      submitDisabled={disabled || !groupId || !memberId}
      submitting={submitting}
      helperText="Chọn nhóm và thành viên để liên kết."
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-group`} className="text-[13px] font-semibold text-gray-700">
          Nhóm
        </Label>
        <NativeSelect
          id={`${uid}-group`}
          value={groupId}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => {
            setGroupId(e.target.value);
            setMemberId('');
            setError(undefined);
          }}
          className="w-full [&_select]:h-11 [&_select]:bg-white sm:[&_select]:h-9"
        >
          <NativeSelectOption value="">Chọn nhóm</NativeSelectOption>
          {groups.map((g: TGroup) => (
            <NativeSelectOption key={g.id} value={g.id}>
              {g.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-member`} className="text-[13px] font-semibold text-gray-700">
          Thành viên
        </Label>
        <NativeSelect
          id={`${uid}-member`}
          value={memberId}
          disabled={!groupId}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => {
            setMemberId(e.target.value);
            setError(undefined);
          }}
          className="w-full [&_select]:h-11 [&_select]:bg-white sm:[&_select]:h-9"
        >
          <NativeSelectOption value="">Chọn thành viên</NativeSelectOption>
          {members.map((m: TMember) => (
            <NativeSelectOption key={m.id} value={m.id}>
              {m.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {groupId && isEmpty(members) && (
          <p className="text-xs text-gray-600 italic">Nhóm này không còn thành viên nào chưa liên kết.</p>
        )}
        <FieldError message={error} />
      </div>
    </SettingsInlineForm>
  );
}
