'use client';

import { FieldError } from '@/components/form/FieldError';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Gender } from '@/types/player.type';
import type { TMemberTitle } from '@/types/member-title.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { isEmpty } from 'lodash';
import { Mars, Venus, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { memberFormSchema, type MemberDraft } from '../schema/member.schema';
import { EMPTY_MEMBER } from '../utils/draft.util';

const GENDER_OPTIONS: { value: Gender; label: string; icon: LucideIcon; activeClassName: string }[] = [
  {
    value: 'MALE',
    label: 'Nam',
    icon: Mars,
    activeClassName: 'aria-pressed:bg-[#e0f2fe] aria-pressed:text-[#0369a1] aria-pressed:hover:bg-[#bae6fd]',
  },
  {
    value: 'FEMALE',
    label: 'Nữ',
    icon: Venus,
    activeClassName: 'aria-pressed:bg-[#fce7f3] aria-pressed:text-[#be185d] aria-pressed:hover:bg-[#fbcfe8]',
  },
];

interface SettingsGroupMemberFormProps {
  title: string;
  initial: MemberDraft;
  titles: TMemberTitle[];
  submitLabel: string;
  /** Khóa nút lưu (VD: mất kết nối Cloud). */
  disabled?: boolean;
  /** Đang lưu danh sách thành viên (chung cho cả trang). */
  submitting?: boolean;
  /**
   * Form thêm: sau khi lưu thành công vẫn mở, xóa tên + chức danh (giữ giới tính) và đưa con trỏ về ô tên.
   * Form sửa: để trống, nơi gọi tự đóng form khi lưu xong.
   */
  keepOpenOnSuccess?: boolean;
  /** Khóa ô chọn chức danh (VD: không cho tự đổi chức danh của chính mình). */
  titleDisabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên, lưu thất bại) để hiện dưới ô tên, hoặc null nếu thành công. */
  onSubmit: (values: MemberDraft) => Promise<string | null>;
  onCancel: VoidFunction;
}

/** Form thêm/sửa thành viên nhóm (tên, giới tính Nam | Nữ, chức danh) trong khung `SettingsInlineForm`. */
export default function SettingsGroupMemberForm({
  title,
  initial,
  titles,
  submitLabel,
  disabled,
  submitting,
  keepOpenOnSuccess,
  titleDisabled,
  onSubmit,
  onCancel,
}: SettingsGroupMemberFormProps) {
  const uid = useId();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isValid, isSubmitting },
  } = useForm<MemberDraft>({ resolver: zodResolver(memberFormSchema), defaultValues: initial, mode: 'onChange' });

  const nameEmpty: boolean = isEmpty(useWatch({ control, name: 'name' }).trim());

  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) {
      setError('name', { message });
      return;
    }
    if (keepOpenOnSuccess) {
      // keepFieldsRef: giữ ref của ô nhập sau reset, nếu không setFocus không tìm thấy ô tên.
      reset({ ...EMPTY_MEMBER, gender: values.gender }, { keepFieldsRef: true });
      setFocus('name');
    }
  });

  return (
    <SettingsInlineForm
      title={title}
      onSubmit={submit}
      onCancel={onCancel}
      submitLabel={submitLabel}
      submitDisabled={disabled || !isValid}
      submitting={isSubmitting || submitting}
      helperText={nameEmpty ? 'Nhập tên thành viên để lưu.' : undefined}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-name`} className="text-xs font-semibold text-gray-600">
          Tên thành viên
          <span className="text-destructive" aria-hidden>
            *
          </span>
        </Label>
        <Input
          id={`${uid}-name`}
          {...register('name')}
          autoFocus
          aria-required
          aria-invalid={!!errors.name}
          placeholder="VD: Sang"
          className="h-10"
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <span id={`${uid}-gender`} className="text-xs font-semibold text-gray-600">
            Giới tính
          </span>
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <ToggleGroup
                variant="outline"
                spacing={0}
                aria-labelledby={`${uid}-gender`}
                value={[field.value]}
                onValueChange={(next: string[]) => {
                  if (!isEmpty(next)) field.onChange(next[0] as Gender);
                }}
                className="w-full"
              >
                {GENDER_OPTIONS.map(({ value, label, icon: Icon, activeClassName }) => (
                  <ToggleGroupItem
                    key={value}
                    value={value}
                    className={cn(
                      'h-10 min-w-0 flex-1 gap-1.5 bg-white text-sm font-semibold',
                      field.value === value ? activeClassName : 'text-gray-600 hover:bg-gray-50',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-role`} className="text-xs font-semibold text-gray-600">
            Chức danh
          </Label>
          <NativeSelect
            id={`${uid}-role`}
            {...register('title_id')}
            disabled={titleDisabled}
            aria-describedby={titleDisabled ? `${uid}-role-hint` : undefined}
            className="w-full [&_select]:h-10"
          >
            <NativeSelectOption value="">Thành viên</NativeSelectOption>
            {titles.map((r) => (
              <NativeSelectOption key={r.id} value={r.id}>
                {r.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {titleDisabled && (
            <p id={`${uid}-role-hint`} className="text-xs text-muted-foreground">
              Bạn không thể tự đổi chức danh của chính mình.
            </p>
          )}
        </div>
      </div>
    </SettingsInlineForm>
  );
}
