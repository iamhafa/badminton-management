'use client';

import { MoneyInput } from '@/components/form/MoneyInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import type { TCourt } from '@/types/court.type';
import type { TGroup } from '@/types/group.type';
import type { TParticipant } from '@/types/player.type';
import type { TSessionInput } from '@/types/session.type';
import type { TShuttlecock } from '@/types/shuttlecock.type';
import { getWeekdayVN } from '@/utils/date.util';
import { formatVND, SHUTTLES_PER_TUBE } from '@/utils/format.util';
import { cn } from 'cn';
import { CalendarDays, Droplet, Feather, Grid2X2, MapPin, Minus, Plus, RotateCcw, UsersRound, Venus } from 'lucide-react';
import Link from 'next/link';
import { ChangeEvent, useId } from 'react';
import { participantOptionLabel } from '../utils/participant-option-label.util';

const COURT_FEE_PRESETS: number[] = [240000, 280000, 300000, 360000];
const WATER_FEE_PRESETS: number[] = [35000, 40000, 50000];

// Giá trị mẫu khi bấm "Khôi phục mẫu ví dụ".
// Giữ nguyên nhóm, sân, loại cầu và ngày chơi; mức trần nữ và giá ống lấy theo nhóm / loại cầu đang chọn.
const DEFAULT_INPUT_VALUES: Omit<
  TSessionInput,
  'iso_date' | 'group_id' | 'court_id' | 'female_cap' | 'shuttlecock_id' | 'shuttle_brand' | 'tube_price' | 'prepayer_id'
> = {
  hours_played: 2,
  court_fee: 280000,
  shuttles_used: 5,
  water_fee: 0,
  water_payer_id: null,
};

interface CalculatorSessionCostFormProps {
  input: TSessionInput;
  onChange: (patch: Partial<TSessionInput>) => void;
  participants: TParticipant[];
  /** Các nhóm hiện có. */
  groups: TGroup[];
  /** Các sân hiện có. */
  courts: TCourt[];
  /** Các loại cầu hiện có. */
  shuttlecocks: TShuttlecock[];
  /** Đổi nhóm (trang cha có thể hỏi xác nhận trước khi xóa lựa chọn người chơi). */
  onGroupChange: (groupId: string) => void;
  /** Có tính tiền nước lọc cho buổi chơi này hay không (tùy chọn). */
  waterEnabled: boolean;
  onWaterEnabledChange: (enabled: boolean) => void;
}

export default function CalculatorSessionCostForm({
  input,
  onChange,
  participants,
  groups,
  courts,
  shuttlecocks,
  onGroupChange,
  waterEnabled,
  onWaterEnabledChange,
}: CalculatorSessionCostFormProps) {
  const uid: string = useId();
  const shuttleUnit: number = input.tube_price / SHUTTLES_PER_TUBE;
  const shuttleTotalCost: number = shuttleUnit * input.shuttles_used;
  const weekday: string = getWeekdayVN(input.iso_date);
  const groupFemaleCap = groups.find((g) => g.id === input.group_id)?.female_cap;
  const selectedShuttlecock = shuttlecocks.find((s) => s.id === input.shuttlecock_id);

  function handleReset() {
    onWaterEnabledChange(false);
    onChange({
      ...DEFAULT_INPUT_VALUES,
      ...(groupFemaleCap ? { female_cap: groupFemaleCap } : {}),
      ...(selectedShuttlecock ? { tube_price: selectedShuttlecock.tube_price } : {}),
    });
  }

  /** Chọn loại cầu: điền sẵn giá ống mặc định của loại đó, giá vẫn sửa được. */
  function handleShuttlecockChange(id: string) {
    const picked = shuttlecocks.find((s) => s.id === id);
    onChange(picked ? { shuttlecock_id: picked.id, tube_price: picked.tube_price } : { shuttlecock_id: null });
  }

  return (
    <div className="rounded-2xl bg-white p-3.5 sm:p-6 shadow-sm border border-gray-100 flex flex-col gap-4 sm:gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2.5">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#d1fae5] text-xs font-bold text-[#047857]">
            1
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight">Thông số chi phí buổi chơi</h2>
            <p className="text-xs text-gray-500">Chọn nhóm, sân và nhập chi phí của buổi chơi hôm nay</p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleReset}
          className="h-9 shrink-0 gap-1 px-2 text-xs font-semibold text-[#059669] hover:bg-emerald-50 hover:text-[#047857] sm:h-8"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Khôi phục mẫu ví dụ</span>
          <span className="sm:hidden">Mẫu ví dụ</span>
        </Button>
      </div>

      {/* Row 0: TGroup + TCourt */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Nhóm */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="session-group" className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Nhóm <span className="text-red-500">*</span>
          </Label>
          <div className="relative">
            <UsersRound className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-gray-400" />
            <NativeSelect
              id="session-group"
              value={input.group_id ?? ''}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => onGroupChange(e.target.value)}
              disabled={groups.length === 0}
              aria-required="true"
              aria-invalid={!input.group_id}
              className={cn(
                'w-full [&_select]:h-10 [&_select]:pl-9 [&_select]:bg-white [&_select]:rounded-lg [&_select]:font-semibold',
                input.group_id
                  ? '[&_select]:border-gray-200'
                  : '[&_select]:border-emerald-500 [&_select]:ring-2 [&_select]:ring-emerald-100',
              )}
            >
              {groups.length === 0 ? (
                <NativeSelectOption value="">Chưa có nhóm nào</NativeSelectOption>
              ) : (
                <>
                  <NativeSelectOption value="">-- Chọn nhóm để bắt đầu --</NativeSelectOption>
                  {groups.map((group: TGroup) => (
                    <NativeSelectOption key={group.id} value={group.id}>
                      {group.name}
                    </NativeSelectOption>
                  ))}
                </>
              )}
            </NativeSelect>
          </div>
          {groups.length === 0 ? (
            <p className="text-[11px] text-gray-500">
              <Link href="/settings/groups" className="font-semibold text-[#059669] underline">
                Tạo nhóm
              </Link>{' '}
              ở Cài đặt để bắt đầu tính tiền.
            </p>
          ) : (
            !input.group_id && (
              <p className="text-[11px] font-semibold text-emerald-600">Chọn nhóm trước tiên để tải thông tin buổi chơi.</p>
            )
          )}
        </div>

        {/* Sân chơi */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="session-court" className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            SÂN CHƠI <span className="text-red-500">*</span>
          </Label>
          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-gray-400" />
            <NativeSelect
              id="session-court"
              value={input.court_id ?? ''}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange({ court_id: e.target.value || null })}
              disabled={!input.group_id || courts.length === 0}
              aria-required="true"
              aria-invalid={!input.court_id}
              className={cn(
                'w-full [&_select]:h-10 [&_select]:pl-9 [&_select]:bg-white [&_select]:rounded-lg [&_select]:font-semibold',
                !input.group_id
                  ? '[&_select]:bg-gray-50 [&_select]:border-gray-200 [&_select]:text-gray-400'
                  : input.court_id
                    ? '[&_select]:border-gray-200'
                    : '[&_select]:border-amber-300',
              )}
            >
              <NativeSelectOption value="">
                {!input.group_id ? '-- Vui lòng chọn nhóm trước --' : '-- Chọn sân --'}
              </NativeSelectOption>
              {courts.map((court: TCourt) => (
                <NativeSelectOption key={court.id} value={court.id}>
                  {court.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          {courts.length === 0 ? (
            <p className="text-[11px] text-gray-500">
              Chưa có sân nào.{' '}
              <Link href="/settings/courts" className="font-semibold text-[#059669] underline">
                Thêm sân
              </Link>{' '}
              ở Cài đặt.
            </p>
          ) : (
            input.group_id && !input.court_id && <p className="text-[11px] text-amber-600">Bắt buộc chọn sân để lưu buổi chơi.</p>
          )}
        </div>
      </div>

      {/* Row 1: Date + Hours */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Ngày chơi */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-date`} className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Ngày chơi
          </Label>
          <div className="flex items-stretch gap-2">
            <div className="relative flex-1">
              <CalendarDays
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500"
                aria-hidden
              />
              <Input
                id={`${uid}-date`}
                type="date"
                value={input.iso_date}
                onChange={(e: ChangeEvent<HTMLInputElement>) => e.target.value && onChange({ iso_date: e.target.value })}
                className="pl-9 h-10 min-h-10 w-full appearance-none [-webkit-appearance:none] scheme-light font-semibold text-gray-800 rounded-lg border-gray-200"
              />
            </div>
            {weekday && (
              <span className="flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#dcfce7] px-3.5 text-xs font-bold text-[#15803d] border border-[#86efac]">
                {weekday}
              </span>
            )}
          </div>
        </div>

        {/* Số giờ chơi */}
        <div className="flex flex-col gap-1.5">
          <Label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Số giờ chơi</Label>
          <div className="flex h-11 items-center overflow-hidden rounded-lg border border-gray-200 bg-white sm:h-10">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Giảm 0,5 giờ"
              onClick={() => onChange({ hours_played: Math.max(0.5, input.hours_played - 0.5) })}
              className="h-full w-11 shrink-0 rounded-none border-r border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100 sm:w-10"
            >
              <Minus className="size-3.5" aria-hidden />
            </Button>
            <div className="flex flex-1 items-center justify-center gap-1.5">
              <span className="text-base font-bold text-gray-900">{input.hours_played}</span>
              <span className="text-xs text-gray-500">tiếng</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Tăng 0,5 giờ"
              onClick={() => onChange({ hours_played: input.hours_played + 0.5 })}
              className="h-full w-11 shrink-0 rounded-none border-l border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100 sm:w-10"
            >
              <Plus className="size-3.5" aria-hidden />
            </Button>
          </div>
        </div>
      </div>

      {/* Row 2: TCourt fee + Female cap */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Tiền thuê sân */}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${uid}-court-fee`} className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Chi phí thuê sân
          </Label>
          <div className="relative">
            <Grid2X2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" aria-hidden />
            <MoneyInput
              id={`${uid}-court-fee`}
              value={input.court_fee}
              onChange={(court_fee: number) => onChange({ court_fee })}
              className="pl-9 pr-12 h-10 font-bold text-gray-900 rounded-lg border-gray-200"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">
              VNĐ
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-0.5">
            {COURT_FEE_PRESETS.map((preset: number) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChange({ court_fee: preset })}
                className={cn(
                  'min-h-9 rounded border px-2.5 py-1 text-xs font-semibold transition-all sm:min-h-0 sm:py-0.5',
                  input.court_fee === preset
                    ? 'bg-[#dcfce7] border-[#16a34a] text-[#15803d]'
                    : 'bg-[#f1f5f9] border-transparent text-gray-600 hover:bg-gray-200',
                )}
              >
                {preset / 1000}k
              </button>
            ))}
          </div>
        </div>

        {/* Mức trần ưu tiên nữ: lấy từ thiết lập nhóm, chỉ đọc */}
        <div className="flex flex-col gap-1.5">
          <Label className="text-[11px] font-bold uppercase tracking-wider text-[#db2777]">Mức trần ưu tiên nữ (tối đa)</Label>
          <div className="flex h-10 items-center gap-2 rounded-lg border border-pink-200 bg-pink-50/40 px-3">
            <Venus className="size-4 shrink-0 text-[#ec4899]" />
            <span className="flex-1 font-bold">{input.group_id ? formatVND(input.female_cap) : 'Chưa chọn nhóm'}</span>
            {input.group_id && <span className="text-xs font-bold text-[#ec4899]">VNĐ/nữ</span>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5 mt-0.5">
            <span className="text-[10px] sm:text-[11px] text-gray-400 italic">
              Lấy từ thiết lập nhóm.{' '}
              <Link
                href={input.group_id ? `/settings/groups/${input.group_id}?edit=1` : '/settings/groups'}
                className="font-semibold text-[#059669] underline not-italic"
              >
                Đổi trong Cài đặt
              </Link>
            </span>
            <span className="text-[10px] sm:text-[11px] text-gray-400 italic">Áp dụng cả Nữ cố định &amp; vãng lai</span>
          </div>
        </div>
      </div>

      {/* Chi phí cầu lông (Card vàng cam) */}
      <div className="rounded-xl border border-[#fde68a] bg-[#fffdf0] p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#b45309] uppercase tracking-wide">
            <Feather className="size-4 text-[#d97706] shrink-0" />
            <span className="uppercase">Chi phí cầu lông</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Loại cầu */}
          <div className="flex flex-col gap-1">
            <Label htmlFor="session-shuttlecock" className="text-[11px] font-medium text-gray-600">
              Loại cầu <span className="text-red-500">*</span>
            </Label>
            <NativeSelect
              id="session-shuttlecock"
              value={input.shuttlecock_id ?? ''}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => handleShuttlecockChange(e.target.value)}
              disabled={!input.group_id || shuttlecocks.length === 0}
              aria-required="true"
              aria-invalid={!input.shuttlecock_id}
              className={cn(
                'w-full [&_select]:h-9 [&_select]:bg-white [&_select]:rounded-md [&_select]:font-medium',
                !input.group_id
                  ? '[&_select]:bg-gray-50 [&_select]:border-gray-200 [&_select]:text-gray-400'
                  : input.shuttlecock_id
                    ? '[&_select]:border-gray-200'
                    : '[&_select]:border-amber-300',
              )}
            >
              <NativeSelectOption value="">
                {!input.group_id ? '-- Vui lòng chọn nhóm trước --' : '-- Chọn loại cầu --'}
              </NativeSelectOption>
              {shuttlecocks.map((shuttlecock: TShuttlecock) => (
                <NativeSelectOption key={shuttlecock.id} value={shuttlecock.id}>
                  {shuttlecock.name}
                  {shuttlecock.is_default ? ' (Mặc định)' : ''}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            {shuttlecocks.length === 0 ? (
              <p className="text-[11px] text-gray-500">
                Chưa có loại cầu nào.{' '}
                <Link href="/settings/shuttlecocks" className="font-semibold text-[#059669] underline">
                  Thêm loại cầu
                </Link>{' '}
                ở Cài đặt.
              </p>
            ) : (
              !input.shuttlecock_id && <p className="text-[11px] text-amber-600">Bắt buộc chọn loại cầu để lưu buổi chơi.</p>
            )}
          </div>

          {/* Giá 1 ống */}
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-tube-price`} className="text-[11px] font-medium text-gray-600">
              Giá 1 ống ({SHUTTLES_PER_TUBE} quả)
            </Label>
            <div className="relative">
              <MoneyInput
                id={`${uid}-tube-price`}
                value={input.tube_price}
                onChange={(tube_price: number) => onChange({ tube_price })}
                className="h-10 bg-white border-gray-200 pr-12 font-semibold text-gray-900 sm:h-9"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-500">đ/ống</span>
            </div>
          </div>

          {/* Số quả đã chơi */}
          <div className="flex flex-col gap-1">
            <Label className="text-[11px] font-medium text-gray-600">Số quả đã chơi</Label>
            <div className="flex h-10 items-center overflow-hidden rounded-md border border-gray-200 bg-white sm:h-9">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Giảm 1 quả"
                onClick={() => onChange({ shuttles_used: Math.max(0, input.shuttles_used - 1) })}
                className="h-full w-10 shrink-0 rounded-none border-r border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100 sm:w-9"
              >
                <Minus className="size-3.5" aria-hidden />
              </Button>
              <div className="flex flex-1 items-center justify-center">
                <span className="text-sm font-bold text-[#b45309]">{input.shuttles_used}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Tăng 1 quả"
                onClick={() => onChange({ shuttles_used: input.shuttles_used + 1 })}
                className="h-full w-10 shrink-0 rounded-none border-l border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100 sm:w-9"
              >
                <Plus className="size-3.5" aria-hidden />
              </Button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#fde68a]/70 pt-2 text-xs">
          <span className="text-gray-500">
            Đơn giá: {formatVND(shuttleUnit)}/quả × {input.shuttles_used} quả
          </span>
          <span className="font-bold text-[#b45309] text-sm">= {formatVND(shuttleTotalCost)}</span>
        </div>
      </div>

      {/* Tiền nước lọc (Card xanh dương) */}
      <div className="rounded-xl border border-[#bfdbfe] bg-[#f0f7ff] p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#1d4ed8] uppercase tracking-wide">
            <Droplet className="size-4 text-[#2563eb] shrink-0" />
            <span className="uppercase">Chi phí nước lọc</span>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-500">
            Tính tiền nước lọc
            <Switch
              checked={waterEnabled}
              onCheckedChange={(checked: boolean) => onWaterEnabledChange(checked === true)}
              className="data-checked:bg-[#2563eb]"
            />
          </label>
        </div>

        {waterEnabled && (
          <>
            {input.water_fee === 0 && (
              <p id={`${uid}-water-fee-error`} role="alert" className="text-[11px] font-semibold text-red-600">
                Bắt buộc nhập số tiền nước khi bật tính tiền nước.
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Số tiền nước */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${uid}-water-fee`} className="text-[11px] font-medium text-gray-600">
                  Số tiền
                </Label>
                <div className="relative">
                  <MoneyInput
                    id={`${uid}-water-fee`}
                    value={input.water_fee}
                    onChange={(water_fee: number) => onChange({ water_fee })}
                    aria-invalid={input.water_fee === 0 || undefined}
                    aria-describedby={input.water_fee === 0 ? `${uid}-water-fee-error` : undefined}
                    className={cn(
                      'h-10 bg-white pr-12 font-bold text-gray-900 rounded-lg',
                      input.water_fee === 0 ? 'border-red-300' : 'border-gray-200',
                    )}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">
                    VNĐ
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-0.5">
                  {WATER_FEE_PRESETS.map((preset: number) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChange({ water_fee: preset })}
                      className={cn(
                        'min-h-9 rounded border px-2.5 py-1 text-xs font-semibold transition-all sm:min-h-0 sm:py-0.5',
                        input.water_fee === preset
                          ? 'bg-[#dbeafe] border-[#3b82f6] text-[#1d4ed8]'
                          : 'bg-white border-gray-200 text-gray-600 hover:bg-blue-50',
                      )}
                    >
                      {preset / 1000}k
                    </button>
                  ))}
                </div>
              </div>

              {/* Người mua nước */}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${uid}-water-payer`} className="text-[11px] font-medium text-gray-600">
                  Người mua nước
                </Label>
                <NativeSelect
                  id={`${uid}-water-payer`}
                  value={input.water_payer_id ?? ''}
                  onChange={(e) => onChange({ water_payer_id: e.target.value || null })}
                  className="w-full [&_select]:h-10 [&_select]:bg-white [&_select]:border-gray-200 [&_select]:rounded-lg"
                >
                  {participants.length === 0 ? (
                    <NativeSelectOption value="">Chưa có người chơi nào được chọn</NativeSelectOption>
                  ) : (
                    participants.map((participant: TParticipant) => (
                      <NativeSelectOption key={participant.id} value={participant.id}>
                        {participantOptionLabel(participant)}
                      </NativeSelectOption>
                    ))
                  )}
                </NativeSelect>
                <p className="text-[11px] text-gray-500">Tiền nước sẽ được trừ thẳng vào số tiền cần đóng của người này.</p>
              </div>
            </div>

            {input.water_fee > 0 && participants.length > 0 && (
              <div className="flex items-center justify-between border-t border-blue-200/70 pt-2 text-xs text-blue-900 font-medium">
                <span>
                  Chia cho <strong>{participants.filter((p) => p.drinks_water).length}</strong> / {participants.length} người có
                  uống nước
                </span>
                <span className="font-bold text-blue-700">
                  ~
                  {formatVND(
                    participants.filter((participant) => participant.drinks_water).length > 0
                      ? input.water_fee / participants.filter((participant) => participant.drinks_water).length
                      : 0,
                  )}
                  /người
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
