'use client';
import { FieldError } from '@/components/form/FieldError';
import { MoneyInput } from '@/components/form/MoneyInput';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatVND, SHUTTLES_PER_TUBE } from '@/utils/format.util';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { shuttlecockFormSchema, type ShuttlecockDraft } from '../schema/shuttlecock.schema';
interface SettingsShuttlecockFormProps {
  title: string;
  initial: ShuttlecockDraft;
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên) để hiện dưới ô tên, hoặc null nếu lưu thành công. */
  onSubmit: (values: ShuttlecockDraft) => Promise<string | null>;
  onCancel: () => void;
}
/** Form thêm/sửa loại cầu, hiện inline khi bấm "Thêm loại cầu" hoặc "Sửa loại cầu". Escape để hủy, Ctrl/Cmd+Enter để lưu. */
export default function SettingsShuttlecockForm({
  title,
  initial,
  submitLabel,
  disabled,
  onSubmit,
  onCancel,
}: SettingsShuttlecockFormProps) {
  const uid: string = useId();
  const {
    register,
    control,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm<ShuttlecockDraft>({
    resolver: zodResolver(shuttlecockFormSchema),
    defaultValues: initial,
    mode: 'onChange',
  });
  const nameEmpty: boolean = watch('name').trim() === '';
  const tubePrice: number = watch('tube_price');
  const helperText: string | undefined = nameEmpty
    ? 'Nhập tên loại cầu để lưu.'
    : tubePrice > 0
      ? undefined
      : 'Nhập giá 1 ống để lưu.';
  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) setError('name', { message });
  });
  return (
    <SettingsInlineForm
      title={title}
      onSubmit={submit}
      onCancel={onCancel}
      submitLabel={submitLabel}
      submitDisabled={disabled || !isValid}
      submitting={isSubmitting}
      helperText={helperText}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-name`} className="text-[13px] font-semibold text-gray-700">
            Tên loại cầu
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
            placeholder="VD: Thành Công"
            className="h-11 placeholder:text-gray-400 sm:h-9"
          />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-price`} className="text-[13px] font-semibold text-gray-700">
            Giá 1 ống ({SHUTTLES_PER_TUBE} quả)
          </Label>
          <div className="relative">
            <Controller
              control={control}
              name="tube_price"
              render={({ field }) => (
                <MoneyInput
                  id={`${uid}-price`}
                  {...field}
                  aria-invalid={!!errors.tube_price}
                  aria-describedby={`${uid}-price-hint`}
                  className="h-11 pr-14 placeholder:text-gray-400 sm:h-9"
                />
              )}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
              đ/ống
            </span>
          </div>
          {errors.tube_price ? (
            <FieldError message={errors.tube_price.message} />
          ) : (
            <p id={`${uid}-price-hint`} aria-live="polite" className="text-[11px] text-gray-500">
              {tubePrice > 0 ? `≈ ${formatVND(Math.round(tubePrice / SHUTTLES_PER_TUBE))}/quả` : ''}
            </p>
          )}
        </div>
      </div>
    </SettingsInlineForm>
  );
}
