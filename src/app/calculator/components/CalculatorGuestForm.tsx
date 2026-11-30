'use client';

import { Input } from '@/components/ui/input';
import type { Gender, GuestSource } from '@/types/player.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { Mars, Plus, Venus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { guestFormSchema, type GuestDraft } from '../schema/guest.schema';

const EMPTY_GUEST: GuestDraft = { name: '', gender: 'MALE', guest_source: 'FRIEND' };

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  title?: string;
  icon?: ReactNode;
  /** Màu nền + chữ khi đang chọn. */
  activeClassName: string;
}

const GENDER_OPTIONS: SegmentOption<Gender>[] = [
  { value: 'MALE', label: 'Nam', icon: <Mars className="size-3.5" />, activeClassName: 'bg-[#e0f2fe] text-[#0369a1]' },
  {
    value: 'FEMALE',
    label: 'Nữ',
    icon: <Venus className="size-3.5" />,
    activeClassName: 'bg-[#fce7f3] text-[#be185d]',
  },
];

const SOURCE_OPTIONS: SegmentOption<GuestSource>[] = [
  { value: 'FRIEND', label: 'Bạn bè', title: 'Bạn bè, người quen', activeClassName: 'bg-[#ffedd5] text-[#9a3412]' },
  { value: 'FACEBOOK', label: 'Facebook', title: 'Tuyển từ Facebook', activeClassName: 'bg-[#1877f2] text-white' },
];

interface SegmentedRadioProps<T extends string> {
  name: string;
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Nhóm radio gốc hiển thị dạng segmented: phím mũi tên đổi lựa chọn, Tab vào/ra nhóm. */
function SegmentedRadio<T extends string>({ name, label, options, value, onChange, disabled }: SegmentedRadioProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'inline-flex h-10 shrink-0 overflow-hidden rounded-lg border bg-white',
        disabled ? 'border-gray-200' : 'border-[#fed7aa]',
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <label
            key={option.value}
            title={option.title}
            className={cn(
              'flex items-center gap-1 px-3 text-xs font-semibold transition-colors has-[:focus-visible]:z-10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#c2410c] has-[:focus-visible]:ring-inset',
              disabled
                ? cn('cursor-not-allowed', active ? 'bg-gray-100 text-gray-600' : 'text-gray-400')
                : cn('cursor-pointer', active ? option.activeClassName : 'text-gray-500 hover:bg-gray-50'),
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={active}
              disabled={disabled}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.icon}
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

interface CalculatorGuestFormProps {
  onAdd: (name: string, gender: Gender, source: GuestSource) => void;
  disabled?: boolean;
}

/** Form thêm người chơi vãng lai: bắt buộc nhập tên. Giới tính và nguồn được giữ lại sau khi thêm. */
export default function CalculatorGuestForm({ onAdd, disabled }: CalculatorGuestFormProps) {
  const hintId = useId();
  const radioName = useId();
  const {
    control,
    handleSubmit,
    reset,
    setFocus,
    formState: { isValid, errors, touchedFields },
  } = useForm<GuestDraft>({
    resolver: zodResolver(guestFormSchema),
    defaultValues: EMPTY_GUEST,
    mode: 'onChange',
  });

  const submit = handleSubmit((values) => {
    if (disabled) return;
    onAdd(values.name.trim(), values.gender, values.guest_source);
    // keepFieldsRef: reset mặc định xoá ref các field, khiến setFocus ngay sau đó không làm gì
    reset({ name: '', gender: values.gender, guest_source: values.guest_source }, { keepFieldsRef: true });
    setFocus('name');
  });

  // Chỉ nhắc khi người dùng đã chạm vào ô tên (gõ rồi xoá, rời ô, hoặc bấm Enter khi rỗng)
  const showNameHint = !disabled && !isValid && (!!errors.name || !!touchedFields.name);
  const describedBy = disabled || showNameHint ? hintId : undefined;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <Input
              {...field}
              value={field.value ?? ''}
              disabled={disabled}
              placeholder="Nhập tên vãng lai"
              aria-label="Tên vãng lai"
              aria-required="true"
              aria-invalid={showNameHint || undefined}
              aria-describedby={describedBy}
              className="h-10 rounded-lg border-gray-200 bg-white text-sm font-medium disabled:bg-gray-50 disabled:text-gray-500"
            />
          )}
        />
        {disabled ? (
          <p id={hintId} className="px-0.5 text-xs font-medium text-gray-600">
            Chọn nhóm ở Bước 1 trước khi thêm vãng lai
          </p>
        ) : showNameHint ? (
          <p id={hintId} className="px-0.5 text-xs font-medium text-red-600">
            Nhập tên vãng lai trước khi thêm
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Controller
          control={control}
          name="gender"
          render={({ field }) => (
            <SegmentedRadio
              name={`${radioName}-gender`}
              label="Giới tính vãng lai"
              options={GENDER_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
            />
          )}
        />
        <Controller
          control={control}
          name="guest_source"
          render={({ field }) => (
            <SegmentedRadio
              name={`${radioName}-source`}
              label="Nguồn vãng lai"
              options={SOURCE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              disabled={disabled}
            />
          )}
        />
        <button
          type="submit"
          disabled={disabled || !isValid}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#c2410c] px-4 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#9a3412] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-600 disabled:shadow-none sm:ml-auto sm:w-auto"
        >
          <Plus className="size-4" />
          <span>Thêm vãng lai</span>
        </button>
      </div>
    </form>
  );
}
