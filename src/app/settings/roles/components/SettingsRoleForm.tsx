'use client';

import { FieldError } from '@/components/form/FieldError';
import SettingsColorIconPicker from '@/components/settings/SettingsColorIconPicker';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ALL_PERMISSION_KEYS, PERMISSION_CATALOG, type PermissionKey, type PermissionScope } from '@/types/permission.type';
import type { RoleColor, RoleIcon } from '@/types/role.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { roleFormSchema, type RoleFormValues } from '../schema/role.schema';

interface SettingsRoleFormProps {
  title: string;
  initial: RoleFormValues;
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên) để hiện dưới ô tên, hoặc null nếu lưu thành công. */
  onSubmit: (values: RoleFormValues) => Promise<string | null>;
  onCancel: () => void;
}

type PermissionItem = (typeof PERMISSION_CATALOG)[number];

const SCOPE_LABELS: Record<PermissionScope, string> = {
  group: 'Phạm vi nhóm',
  global: 'Phạm vi toàn hệ thống',
};

const PERMISSION_GROUPS: { scope: PermissionScope; group: string; items: PermissionItem[] }[] = (
  ['group', 'global'] as const
).map((scope) => ({
  scope,
  group: SCOPE_LABELS[scope],
  items: PERMISSION_CATALOG.filter((item) => item.scope === scope),
}));

/** Form thêm/sửa vai trò, hiện inline khi bấm "Thêm vai trò" hoặc "Sửa vai trò". Escape để hủy, Ctrl/Cmd+Enter để lưu. */
export default function SettingsRoleForm({ title, initial, submitLabel, disabled, onSubmit, onCancel }: SettingsRoleFormProps) {
  const uid = useId();
  const {
    register,
    control,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isValid, isSubmitting },
  } = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: initial,
    mode: 'onChange',
  });

  const watchedName: string = useWatch({ control, name: 'name' });
  const watchedColor: RoleColor = useWatch({ control, name: 'color' });
  const watchedIcon: '' | RoleIcon = useWatch({ control, name: 'icon' });
  const watchedPermissions: PermissionKey[] = useWatch({ control, name: 'permissions' });

  function togglePermission(key: PermissionKey): void {
    const exists = watchedPermissions.includes(key);
    const next: PermissionKey[] = exists ? watchedPermissions.filter((item) => item !== key) : [...watchedPermissions, key];
    setValue('permissions', next, { shouldValidate: true, shouldDirty: true });
  }

  function handleSelectAllToggle(): void {
    const allSelected = watchedPermissions.length === ALL_PERMISSION_KEYS.length;
    const next: PermissionKey[] = allSelected ? [] : [...ALL_PERMISSION_KEYS];
    setValue('permissions', next, { shouldValidate: true, shouldDirty: true });
  }

  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) setError('name', { message });
  });

  const allPermissionsSelected = watchedPermissions.length === ALL_PERMISSION_KEYS.length;

  const nameEmpty: boolean = (watchedName ?? '').trim() === '';

  return (
    <SettingsInlineForm
      title={title}
      onSubmit={submit}
      onCancel={onCancel}
      submitLabel={submitLabel}
      submitDisabled={disabled || !isValid}
      submitting={isSubmitting}
      helperText={nameEmpty ? 'Nhập tên vai trò để lưu.' : undefined}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-name`} className="text-[13px] font-semibold text-gray-700">
            Tên vai trò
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

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-description`} className="text-[13px] font-semibold text-gray-700">
            Mô tả ngắn (không bắt buộc)
          </Label>
          <Input
            id={`${uid}-description`}
            {...register('description')}
            placeholder="VD: Quản lý thu chi và đánh dấu thanh toán"
            disabled={disabled}
            className="h-11 placeholder:text-gray-400 sm:h-9"
          />
        </div>
      </div>

      <SettingsColorIconPicker
        color={watchedColor}
        icon={watchedIcon}
        previewName={watchedName ?? ''}
        disabled={disabled}
        onColorChange={(value) => setValue('color', value, { shouldValidate: true, shouldDirty: true })}
        onIconChange={(value) => setValue('icon', value, { shouldValidate: true, shouldDirty: true })}
      />

      {/* Danh sách checkbox quyền hạn theo PERMISSION_CATALOG */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-600">
            Quyền hạn ({watchedPermissions.length}/{ALL_PERMISSION_KEYS.length})
          </span>
          <Button
            type="button"
            variant="link"
            size="sm"
            disabled={disabled}
            onClick={handleSelectAllToggle}
            className="h-auto p-0 text-xs font-medium text-emerald-700 hover:text-emerald-800"
          >
            {allPermissionsSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </Button>
        </div>

        <div className="flex flex-col gap-3 rounded-md border border-emerald-200/70 bg-white p-2.5">
          {PERMISSION_GROUPS.map(({ group, items }) => (
            <div key={group} className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</span>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {items.map((perm) => {
                  const checked = watchedPermissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={cn(
                        'flex cursor-pointer items-start gap-2 rounded-md border px-2.5 py-2 transition-colors',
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
          ))}
        </div>
      </div>
    </SettingsInlineForm>
  );
}
