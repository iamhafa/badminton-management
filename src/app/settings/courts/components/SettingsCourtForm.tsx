'use client';
import { FieldError } from '@/components/form/FieldError';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { courtFormSchema, type CourtDraft } from '../schema/court.schema';
interface SettingsCourtFormProps {
  title: string;
  initial: CourtDraft;
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên) để hiện dưới ô tên, hoặc null nếu lưu thành công. */
  onSubmit: (values: CourtDraft) => Promise<string | null>;
  onCancel: () => void;
}
/** Form thêm/sửa sân, hiện inline khi bấm "Thêm sân" hoặc "Sửa sân". Escape để hủy, Ctrl/Cmd+Enter để lưu. */
export default function SettingsCourtForm({ title, initial, submitLabel, disabled, onSubmit, onCancel }: SettingsCourtFormProps) {
  const uid: string = useId();
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isValid, isSubmitting },
  } = useForm<CourtDraft>({ resolver: zodResolver(courtFormSchema), defaultValues: initial, mode: 'onChange' });
  const nameEmpty: boolean = watch('name').trim() === '';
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
      helperText={nameEmpty ? 'Nhập tên sân để lưu.' : undefined}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-name`} className="text-[13px] font-semibold text-gray-700">
            Tên sân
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
            placeholder="VD: Sân Mỹ Đình"
            className="h-11 placeholder:text-gray-400 sm:h-9"
          />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-address`} className="text-[13px] font-semibold text-gray-700">
            Địa chỉ (không bắt buộc)
          </Label>
          <textarea
            id={`${uid}-address`}
            {...register('address')}
            rows={2}
            placeholder="VD: đường Lê Đức Thọ, Từ Liêm"
            className="field-sizing-content min-h-17 w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-gray-400 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
          />
        </div>
      </div>
    </SettingsInlineForm>
  );
}
