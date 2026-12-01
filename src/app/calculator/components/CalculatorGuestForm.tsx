'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Gender, GuestSource } from '@/types/player.type';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { Mars, Plus, Users, Venus } from 'lucide-react';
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
  {
    value: 'MALE',
    label: 'Nam',
    icon: <Mars className="size-3.5" aria-hidden="true" />,
    activeClassName: 'aria-pressed:bg-[#e0f2fe] aria-pressed:text-[#0369a1] aria-pressed:hover:bg-[#bae6fd]',
  },
  {
    value: 'FEMALE',
    label: 'Nữ',
    icon: <Venus className="size-3.5" aria-hidden="true" />,
    activeClassName: 'aria-pressed:bg-[#fce7f3] aria-pressed:text-[#be185d] aria-pressed:hover:bg-[#fbcfe8]',
  },
];

const SOURCE_OPTIONS: SegmentOption<GuestSource>[] = [
  {
    value: 'FRIEND',
    label: 'Bạn bè',
    title: 'Bạn bè, người quen',
    icon: <Users className="size-3.5" aria-hidden="true" />,
    activeClassName: 'aria-pressed:bg-[#ffedd5] aria-pressed:text-[#9a3412] aria-pressed:hover:bg-[#fed7aa]',
  },
  {
    value: 'FACEBOOK',
    label: 'Facebook',
    title: 'Tuyển từ Facebook',
    activeClassName: 'aria-pressed:bg-[#1877f2] aria-pressed:text-white aria-pressed:hover:bg-[#166fe5]',
  },
];

interface SegmentedRadioProps<T extends string> {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Nhóm nút chọn shadcn ToggleGroup: phím mũi tên đổi lựa chọn, Tab vào/ra nhóm. */
function SegmentedRadio<T extends string>({ label, options, value, onChange, disabled }: SegmentedRadioProps<T>) {
  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      aria-label={label}
      value={[value]}
      onValueChange={(next: string[]) => {
        if (next.length > 0) onChange(next[0] as T);
      }}
      disabled={disabled}
      className="w-full sm:w-fit"
    >
      {options.map((option: SegmentOption<T>) => {
        const active: boolean = option.value === value;

        return (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            title={option.title}
            className={cn(
              'h-9 min-w-0 flex-1 gap-1 border-[#fed7aa] bg-white px-2 text-xs font-semibold sm:h-10 sm:flex-initial sm:gap-1.5 sm:px-3',
              disabled
                ? active
                  ? 'border-gray-200 aria-pressed:bg-gray-100 aria-pressed:text-gray-600'
                  : 'border-gray-200 text-gray-400'
                : active
                  ? option.activeClassName
                  : 'text-gray-600 hover:bg-gray-50',
            )}
          >
            {option.icon}
            {option.label}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}

interface CalculatorGuestFormProps {
  onAdd: (name: string, gender: Gender, source: GuestSource) => void;
  disabled?: boolean;
}

/** Form thêm người chơi vãng lai: bắt buộc nhập tên. Giới tính và nguồn được giữ lại sau khi thêm. */
export default function CalculatorGuestForm({ onAdd, disabled }: CalculatorGuestFormProps) {
  const uid: string = useId();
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
  const showNameHint: boolean = !disabled && !isValid && (!!errors.name || !!touchedFields.name);
  const describedBy = disabled || showNameHint ? `${uid}-hint` : undefined;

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
          <p id={`${uid}-hint`} className="px-0.5 text-xs font-medium text-gray-600">
            Chọn nhóm ở Bước 1 trước khi thêm vãng lai
          </p>
        ) : (
          showNameHint && (
            <p id={`${uid}-hint`} className="px-0.5 text-xs font-medium text-red-600">
              Nhập tên vãng lai trước khi thêm
            </p>
          )
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {/* Mobile: hai nhóm nằm cạnh nhau trên một hàng để form gọn hơn */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <SegmentedRadio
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
                label="Nguồn vãng lai"
                options={SOURCE_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                disabled={disabled}
              />
            )}
          />
        </div>
        <Button
          type="submit"
          disabled={disabled || !isValid}
          className="h-10 w-full rounded-lg bg-[#c2410c] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#9a3412] disabled:bg-gray-200 disabled:text-gray-600 disabled:opacity-100 disabled:shadow-none sm:ml-auto sm:h-10 sm:w-auto"
        >
          <Plus className="size-4" aria-hidden />
          <span>Thêm vãng lai</span>
        </Button>
      </div>
    </form>
  );
}
