'use client';

import { FieldError } from '@/components/form/FieldError';
import SettingsColorIconPicker from '@/components/settings/SettingsColorIconPicker';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GROUP_PERMISSION_KEYS, PERMISSION_CATALOG, type PermissionKey } from '@/types/permission.type';
import type { RoleColor, RoleIcon } from '@/types/role.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { titleFormSchema, type TitleFormValues } from '../schema/title.schema';

interface SettingsTitleFormProps {
  title: string;
  initial: TitleFormValues;
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên) để hiện dưới ô tên, hoặc null nếu lưu thành công. */
  onSubmit: (values: TitleFormValues) => Promise<string | null>;
  onCancel: () => void;
}

/** Chỉ các quyền Phạm vi nhóm; quyền toàn hệ thống không gán được cho Chức danh. */
const GROUP_PERMISSIONS = PERMISSION_CATALOG.filter((p) => p.scope === 'group');

/** Form thêm/sửa chức danh, hiện inline. Escape để hủy, Ctrl/Cmd+Enter để lưu. */
export default function SettingsTitleForm({ title, initial, submitLabel, disabled, onSubmit, onCancel }: SettingsTitleFormProps) {
  const uid = useId();
  const {
    register,
    control,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<TitleFormValues>({
    resolver: zodResolver(titleFormSchema),
    defaultValues: initial,
    mode: 'onChange',
  });

  const watchedName: string = useWatch({ control, name: 'name' });
  const watchedColor: RoleColor = useWatch({ control, name: 'color' });
  const watchedIcon: '' | RoleIcon = useWatch({ control, name: 'icon' });
  const watchedPermissions: PermissionKey[] = useWatch({ control, name: 'permissions' });

  function togglePermission(key: PermissionKey): void {
    const next: PermissionKey[] = watchedPermissions.includes(key)
      ? watchedPermissions.filter((item) => item !== key)
      : [...watchedPermissions, key];
    setValue('permissions', next, { shouldValidate: true, shouldDirty: true });
  }

  const allSelected: boolean = watchedPermissions.length === GROUP_PERMISSION_KEYS.length;

  function handleSelectAllToggle(): void {
    setValue('permissions', allSelected ? [] : [...GROUP_PERMISSION_KEYS], { shouldValidate: true, shouldDirty: true });
  }

  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) setError('name', { message });
  });

  const nameEmpty: boolean = (watchedName ?? '').trim() === '';

  return (
    <SettingsInlineForm
      title={title}
      onSubmit={submit}
      onCancel={onCancel}
      submitLabel={submitLabel}
      submitDisabled={disabled || !isValid}
      submitting={isSubmitting}
      helperText={nameEmpty ? 'Nhập tên chức danh để lưu.' : undefined}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-name`} className="text-[13px] font-semibold text-gray-700">
          Tên chức danh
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
          placeholder="VD: Thủ quỹ"
          disabled={disabled}
          className="h-11 placeholder:text-gray-400 sm:h-9"
        />
        <FieldError message={errors.name?.message} />
      </div>

      <SettingsColorIconPicker
        color={watchedColor}
        icon={watchedIcon}
        previewName={watchedName ?? ''}
        disabled={disabled}
        onColorChange={(value) => setValue('color', value, { shouldValidate: true, shouldDirty: true })}
        onIconChange={(value) => setValue('icon', value, { shouldValidate: true, shouldDirty: true })}
      />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-600">
            Quyền trong nhóm ({watchedPermissions.length}/{GROUP_PERMISSION_KEYS.length})
          </span>
          <Button
            type="button"
            variant="link"
            size="sm"
            disabled={disabled}
            onClick={handleSelectAllToggle}
            className="h-auto min-h-8 p-0 text-xs font-medium text-emerald-700 hover:text-emerald-800"
          >
            {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-1.5 rounded-md border border-emerald-200/70 bg-white p-2.5 sm:grid-cols-2">
          {GROUP_PERMISSIONS.map((perm) => {
            const checked: boolean = watchedPermissions.includes(perm.key);
            return (
              <label
                key={perm.key}
                className={cn(
                  'flex min-h-11 cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 transition-colors',
                  checked
                    ? 'border-emerald-300 bg-emerald-50/60'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50',
                  disabled && 'cursor-not-allowed opacity-60',
                )}
              >
                <Checkbox
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={() => togglePermission(perm.key)}
                  className="mt-0.5"
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-xs font-semibold text-gray-900">{perm.label}</span>
                  <span className="text-[11px] leading-snug text-muted-foreground">{perm.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </SettingsInlineForm>
  );
}
