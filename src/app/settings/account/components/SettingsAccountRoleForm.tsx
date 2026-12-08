'use client';

import { FieldError } from '@/components/form/FieldError';
import SettingsInlineForm from '@/components/settings/SettingsInlineForm';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { PERMISSION_CATALOG } from '@/types/permission.type';
import type { TRole } from '@/types/role.type';
import { isEmpty } from 'lodash';
import { useId, useState, type ChangeEvent, type SubmitEventHandler } from 'react';

interface SettingsAccountRoleFormProps {
  /** Tên hiển thị của tài khoản đang đổi vai trò (dùng trong tiêu đề). */
  email: string;
  /** Vai trò hiện tại (`null` = chưa có). */
  initialRoleId: string | null;
  /** Các vai trò được phép gán. */
  roles: TRole[];
  disabled?: boolean;
  /** Trả về thông báo lỗi để hiện dưới ô chọn, hoặc null nếu lưu thành công. */
  onSubmit: (roleId: string | null) => Promise<string | null>;
  onCancel: () => void;
}

/** Form đổi vai trò đăng nhập của 1 tài khoản, mở inline thay cho dòng. Có xem trước quyền của vai trò đang chọn. */
export default function SettingsAccountRoleForm({
  email,
  initialRoleId,
  roles,
  disabled,
  onSubmit,
  onCancel,
}: SettingsAccountRoleFormProps) {
  const uid: string = useId();
  const [roleId, setRoleId] = useState<string>(initialRoleId ?? '');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const selected: TRole | undefined = roles.find((r: TRole) => r.id === roleId);
  const unchanged: boolean = roleId === (initialRoleId ?? '');

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(undefined);
    const message: string | null = await onSubmit(roleId || null);
    if (message) setError(message);
    setSubmitting(false);
  };

  return (
    <SettingsInlineForm
      title={`Đổi vai trò của ${email}`}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      submitLabel="Lưu"
      submitDisabled={disabled || unchanged}
      submitting={submitting}
      helperText="Chọn vai trò khác để lưu."
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-role`} className="text-[13px] font-semibold text-gray-700">
          Vai trò đăng nhập
        </Label>
        <NativeSelect
          id={`${uid}-role`}
          value={roleId}
          onChange={(e: ChangeEvent<HTMLSelectElement>) => setRoleId(e.target.value)}
          className="w-full [&_select]:h-11 [&_select]:bg-white sm:[&_select]:h-9"
        >
          <NativeSelectOption value="">Không có vai trò (chỉ được xem)</NativeSelectOption>
          {roles.map((r: TRole) => (
            <NativeSelectOption key={r.id} value={r.id}>
              {r.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError message={error} />
      </div>
      <div className="flex flex-col gap-1.5" aria-live="polite">
        <span className="text-xs font-semibold text-gray-600">Quyền của vai trò này</span>
        {selected?.is_admin ? (
          <p className="text-xs text-gray-700">
            Mọi quyền toàn hệ thống (nhóm, sân, cầu, chức danh, phân quyền). Không gồm tính tiền và thu tiền của nhóm.
          </p>
        ) : isEmpty(selected?.role_permissions) ? (
          <p className="text-xs text-gray-600 italic">Không có quyền thao tác nào, chỉ được xem Thống kê và Lịch sử.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {selected?.role_permissions.map(({ permission_key }) => (
              <Badge
                key={permission_key}
                variant="outline"
                className="border-gray-200 bg-white text-[11px] font-medium text-gray-700"
              >
                {PERMISSION_CATALOG.find((p) => p.key === permission_key)?.label ?? permission_key}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </SettingsInlineForm>
  );
}
