'use client';

import RoleBadge, { ROLE_ICON_MAP } from '@/components/common/RoleBadge';
import { ROLE_COLORS, ROLE_ICON_LABELS, type RoleColor, type RoleColorMeta, type RoleIcon } from '@/types/role.type';
import { cn } from 'cn';

interface SettingsColorIconPickerProps {
  color: RoleColor;
  /** Chuỗi rỗng = chấm tròn (không icon). */
  icon: '' | RoleIcon;
  /** Tên hiển thị trong huy hiệu xem trước. */
  previewName: string;
  disabled?: boolean;
  onColorChange: (color: RoleColor) => void;
  onIconChange: (icon: '' | RoleIcon) => void;
}

const COLOR_OPTIONS = Object.entries(ROLE_COLORS) as [RoleColor, RoleColorMeta][];
const ICON_OPTIONS = Object.entries(ROLE_ICON_LABELS) as [RoleIcon, string][];

/** Bộ chọn màu và biểu tượng cho huy hiệu (vai trò, chức danh), kèm xem trước. */
export default function SettingsColorIconPicker({
  color,
  icon,
  previewName,
  disabled,
  onColorChange,
  onIconChange,
}: SettingsColorIconPickerProps) {
  return (
    <>
      {/* Bộ chọn màu badge trực quan */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-gray-600">Màu sắc hiển thị</span>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span>Xem trước:</span>
            <RoleBadge name={previewName.trim() || 'Xem trước'} color={color} icon={icon || null} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_OPTIONS.map(([colorKey, meta]) => {
            const selected = color === colorKey;
            return (
              <button
                key={colorKey}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => onColorChange(colorKey)}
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
            aria-pressed={icon === ''}
            disabled={disabled}
            onClick={() => onIconChange('')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50',
              icon === ''
                ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/30'
                : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50',
            )}
          >
            <span className={cn('size-2 rounded-full shrink-0', ROLE_COLORS[color].dotClass)} />
            <span>Chấm tròn</span>
          </button>

          {ICON_OPTIONS.map(([iconKey, iconLabel]) => {
            const IconComponent = ROLE_ICON_MAP[iconKey];
            const selected = icon === iconKey;
            return (
              <button
                key={iconKey}
                type="button"
                aria-pressed={selected}
                disabled={disabled}
                onClick={() => onIconChange(iconKey)}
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
    </>
  );
}
