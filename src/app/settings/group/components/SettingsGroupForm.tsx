'use client';

import { FieldError } from '@/components/form/FieldError';
import { MoneyInput } from '@/components/form/MoneyInput';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { TCourt } from '@/types/court.type';
import { FEMALE_CAP_PRESETS } from '@/utils/format.util';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { groupFormSchema, type GroupDraft } from '../schema/group.schema';

interface SettingsGroupFormProps {
  /** Tiêu đề khung `SettingsInlineForm` (VD: "Tạo nhóm mới", "Sửa thông tin nhóm"). */
  title: string;
  initial: GroupDraft;
  courts: TCourt[];
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi để hiển thị (VD: trùng tên), hoặc null nếu lưu thành công. */
  onSubmit: (draft: GroupDraft) => Promise<string | null>;
  onCancel: () => void;
}

export default function SettingsGroupForm({
  title,
  initial,
  courts,
  submitLabel,
  disabled,
  onSubmit,
  onCancel,
}: SettingsGroupFormProps) {
  const uid = useId();
  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm<GroupDraft>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: initial,
    mode: 'onChange',
  });

  const nameEmpty: boolean = watch('name').trim() === '';
  const capEmpty: boolean = !watch('female_cap');

  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) setError('root.server', { message });
  });

  const fields = (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-name`} className="text-xs font-semibold text-gray-600">
          Tên nhóm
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
          placeholder="VD: Vụt Cầu Lông"
        />
        <FieldError message={errors.name?.message} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-cap`} className="text-xs font-semibold text-gray-600">
            Mức trần ưu tiên nữ
          </Label>
          <Controller
            control={control}
            name="female_cap"
            render={({ field }) => (
              <>
                <div className="relative">
                  <MoneyInput id={`${uid}-cap`} {...field} aria-invalid={!!errors.female_cap} className="pr-16" />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                    VNĐ/nữ
                  </span>
                </div>
                <div className="flex gap-1.5">
                  {FEMALE_CAP_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => field.onChange(preset)}
                      className={cn(
                        'min-h-9 rounded border px-2.5 py-1 text-xs font-semibold transition-all sm:min-h-0 sm:py-0.5',
                        field.value === preset
                          ? 'bg-[#fce7f3] border-[#f472b6] text-[#be185d]'
                          : 'bg-[#f1f5f9] border-transparent text-gray-600 hover:bg-gray-200',
                      )}
                    >
                      {preset / 1000}k
                    </button>
                  ))}
                </div>
              </>
            )}
          />
          <FieldError message={errors.female_cap?.message} />
          <p className="text-[11px] text-gray-500">
            Mỗi bạn nữ trả tối đa số tiền này (chưa gồm tiền nước). Nếu chia đều vượt mức trần, phần còn thiếu do các bạn nam chia
            nhau.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-court`} className="text-xs font-semibold text-gray-600">
            Sân hay chơi (không bắt buộc)
          </Label>
          <NativeSelect id={`${uid}-court`} {...register('default_court_id')} className="w-full">
            <NativeSelectOption value="">Chưa chọn</NativeSelectOption>
            {courts.map((v) => (
              <NativeSelectOption key={v.id} value={v.id}>
                {v.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <p className="text-[11px] text-gray-500">Tự điền khi chọn nhóm này ở màn hình tính tiền.</p>
        </div>
      </div>

      <FieldError message={errors.root?.server?.message} />
    </>
  );

  return (
    <SettingsInlineForm
      title={title}
      onSubmit={submit}
      onCancel={onCancel}
      submitLabel={submitLabel}
      submitDisabled={disabled || !isValid}
      submitting={isSubmitting}
      helperText={nameEmpty ? 'Nhập tên nhóm để lưu.' : capEmpty ? 'Nhập mức trần nữ để lưu.' : undefined}
    >
      {fields}
    </SettingsInlineForm>
  );
}
