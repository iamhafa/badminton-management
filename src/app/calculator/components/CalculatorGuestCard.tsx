'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { GuestSource, TParticipant } from '@/types/player.type';
import { cn } from 'cn';
import { isEmpty } from 'lodash';
import { GlassWater, Mars, Trash2, Venus } from 'lucide-react';
import { useId } from 'react';

const SOURCE_OPTIONS: { value: GuestSource; label: string; title: string }[] = [
  { value: 'FRIEND', label: 'Bạn bè', title: 'Bạn bè, người quen' },
  { value: 'FACEBOOK', label: 'Facebook', title: 'Tuyển từ Facebook' },
];

interface CalculatorGuestCardProps {
  guest: TParticipant;
  /** Số thứ tự hiển thị, bắt đầu từ 1. */
  index: number;
  drinksWater: boolean;
  onToggleSource?: () => void;
  onToggleWater?: () => void;
  onRename: (name: string) => void;
  onRemove: () => void;
}

/** Thẻ 1 người chơi vãng lai: hàng 1 sửa tên và nút xoá, hàng 2 là nguồn, nước, giới tính. */
export default function CalculatorGuestCard({
  guest,
  index,
  drinksWater,
  onToggleSource,
  onToggleWater,
  onRename,
  onRemove,
}: CalculatorGuestCardProps) {
  const errorId: string = useId();
  const isMale: boolean = guest.gender === 'MALE';
  const nameMissing: boolean = isEmpty(guest.name.trim());
  const source: GuestSource = guest.guest_source === 'FACEBOOK' ? 'FACEBOOK' : 'FRIEND';

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-xl border bg-white px-3 py-2.5 shadow-2xs',
        nameMissing ? 'border-red-300' : 'border-amber-200',
      )}
    >
      {/* Hàng 1: tên + nút xoá cố định ở góc phải, không bị đẩy xuống khi hàng nhãn dài */}
      <div className="flex min-w-0 items-start gap-1.5">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Input
            value={guest.name}
            onChange={(e) => onRename(e.target.value)}
            placeholder="Tên vãng lai"
            aria-label={`Tên vãng lai ${index}`}
            aria-invalid={nameMissing || undefined}
            aria-describedby={nameMissing ? errorId : undefined}
            className="h-8 min-w-0 border-transparent px-1.5 text-sm font-semibold text-gray-900 shadow-none hover:border-gray-200 md:text-sm"
          />
          {nameMissing ? (
            <p id={errorId} className="px-1.5 text-[11px] font-medium text-red-600">
              Nhập tên vãng lai
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Xoá ${nameMissing ? `vãng lai ${index}` : guest.name}`}
          title="Xoá"
          className="size-9 shrink-0 text-gray-500 hover:bg-red-50 hover:text-red-600 sm:size-8"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div
          role="group"
          aria-label="Nguồn vãng lai"
          className="inline-flex shrink-0 overflow-hidden rounded-md border border-[#fed7aa] bg-white"
        >
          {SOURCE_OPTIONS.map((option) => {
            const active = option.value === source;
            return (
              <button
                key={option.value}
                type="button"
                title={option.title}
                aria-pressed={active}
                disabled={!onToggleSource}
                onClick={() => {
                  if (!active) onToggleSource?.();
                }}
                className={cn(
                  'h-7 px-2 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed',
                  active
                    ? option.value === 'FACEBOOK'
                      ? 'bg-[#1877f2] text-white'
                      : 'bg-[#ffedd5] text-[#9a3412]'
                    : 'text-gray-500 hover:bg-gray-50',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {onToggleWater && (
          <button
            type="button"
            onClick={onToggleWater}
            aria-pressed={drinksWater}
            title={drinksWater ? 'Đang tính tiền nước (bấm để miễn tiền nước)' : 'Không tính tiền nước (bấm để tính tiền nước)'}
            className={cn(
              'flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-all',
              drinksWater
                ? 'border-sky-200 bg-sky-50 text-sky-700 shadow-2xs hover:bg-sky-100'
                : 'border-dashed border-gray-300 bg-gray-100 text-gray-500 line-through hover:bg-gray-200',
            )}
          >
            <GlassWater className="size-3" />
            Nước
          </button>
        )}

        <span
          className={cn(
            'flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold',
            isMale ? 'bg-[#e0f2fe] text-[#0369a1]' : 'bg-[#fce7f3] text-[#be185d]',
          )}
        >
          {isMale ? <Mars className="size-3" /> : <Venus className="size-3" />}
          {isMale ? 'Nam' : 'Nữ'}
        </span>
      </div>
    </div>
  );
}
