'use client';

import RoleBadge, { ROLE_ICON_MAP } from '@/components/common/RoleBadge';
import { FieldError } from '@/components/form/FieldError';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  PERMISSION_CATALOG,
  ROLE_COLORS,
  ROLE_ICON_LABELS,
  type PermissionKey,
  type PermissionMeta,
  type RoleColor,
  type RoleColorMeta,
  type RoleIcon,
} from '@/types/role.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { roleFormSchema, type RoleFormValues } from '../schemas/role.schema';

interface SettingsRoleFormProps {
  initial: RoleFormValues;
  submitLabel: string;
  disabled?: boolean;
  /** Trả về thông báo lỗi (VD: trùng tên) để hiện dưới ô tên, hoặc null nếu lưu thành công. */
  onSubmit: (values: RoleFormValues) => Promise<string | null>;
  onCancel: () => void;
}

const COLOR_OPTIONS = Object.entries(ROLE_COLORS) as [RoleColor, RoleColorMeta][];
const ICON_OPTIONS = Object.entries(ROLE_ICON_LABELS) as [RoleIcon, string][];

const PERMISSION_GROUPS: { group: string; items: PermissionMeta[] }[] = PERMISSION_CATALOG.reduce<
  { group: string; items: PermissionMeta[] }[]
>((acc, item) => {
  const existing = acc.find((entry) => entry.group === item.group);
  if (existing) {
    existing.items.push(item);
  } else {
    acc.push({ group: item.group, items: [item] });
  }
  return acc;
}, []);

/** Form thêm/sửa vai trò, hiện trong khung xanh khi bấm "Thêm vai trò" hoặc nút sửa. Escape để hủy. */
export default function SettingsRoleForm({ initial, submitLabel, disabled, onSubmit, onCancel }: SettingsRoleFormProps) {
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
    const allSelected = watchedPermissions.length === PERMISSION_CATALOG.length;
    const next: PermissionKey[] = allSelected ? [] : PERMISSION_CATALOG.map((item) => item.key);
    setValue('permissions', next, { shouldValidate: true, shouldDirty: true });
  }

  const submit = handleSubmit(async (values) => {
    const message = await onSubmit(values);
    if (message) setError('name', { message });
  });

  const allPermissionsSelected = watchedPermissions.length === PERMISSION_CATALOG.length;

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      noValidate
      className="flex flex-col gap-4 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-name`} className="text-xs font-semibold text-gray-600">
            Tên vai trò
          </Label>
          <Input
            id={`${uid}-name`}
            {...register('name')}
            autoFocus
            aria-invalid={!!errors.name}
            placeholder="VD: Thủ quỹ"
            disabled={disabled}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-description`} className="text-xs font-semibold text-gray-600">
            Mô tả ngắn (không bắt buộc)
          </Label>
          <Input
            id={`${uid}-description`}
            {...register('description')}
            placeholder="VD: Quản lý thu chi và đánh dấu thanh toán"
            disabled={disabled}
          />
        </div>
      </div>

      {/* Bộ chọn màu badge trực quan */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-600">Màu sắc hiển thị</span>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Xem trước:</span>
            <RoleBadge name={watchedName?.trim() || 'Xem trước'} color={watchedColor} icon={watchedIcon || null} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map(([colorKey, meta]) => {
            const selected = watchedColor === colorKey;
            return (
              <button
                key={colorKey}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => setValue('color', colorKey, { shouldValidate: true, shouldDirty: true })}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50',
                  selected
                    ? cn(meta.badgeClass, 'border-transparent ring-2 ring-emerald-600/60 ring-offset-1')
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50',
                )}
              >
                <span className={cn('size-2.5 rounded-full shrink-0', meta.dotClass)} />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bộ chọn icon badge trực quan */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-gray-600">Biểu tượng (Icon)</span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={watchedIcon === ''}
            disabled={disabled}
            onClick={() => setValue('icon', '', { shouldValidate: true, shouldDirty: true })}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50',
              watchedIcon === ''
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/30'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50',
            )}
          >
            <span className={cn('size-2 rounded-full shrink-0', ROLE_COLORS[watchedColor].dotClass)} />
            <span>Chấm tròn</span>
          </button>

          {ICON_OPTIONS.map(([iconKey, iconLabel]) => {
            const IconComponent = ROLE_ICON_MAP[iconKey];
            const selected = watchedIcon === iconKey;
            return (
              <button
                key={iconKey}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => setValue('icon', iconKey, { shouldValidate: true, shouldDirty: true })}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50',
                  selected
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/30'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50',
                )}
              >
                <IconComponent className="size-3.5 shrink-0" />
                <span>{iconLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Danh sách checkbox quyền hạn theo PERMISSION_CATALOG */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-600">
            Quyền hạn ({watchedPermissions.length}/{PERMISSION_CATALOG.length})
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={handleSelectAllToggle}
            className="cursor-pointer text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
          >
            {allPermissionsSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
          </button>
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

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
        <Button type="submit" disabled={disabled || !isValid || isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
