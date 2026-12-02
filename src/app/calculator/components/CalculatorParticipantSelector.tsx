'use client';

import RoleBadge from '@/components/common/RoleBadge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { Gender, GuestSource, TMember, TParticipant } from '@/types/player.type';
import type { TMemberTitle } from '@/types/member-title.type';
import { cn } from 'cn';
import { Edit3, GlassWater, Mars, UserPlus, Users, Venus } from 'lucide-react';
import { useMemo } from 'react';
import type { TPrepayerResolution } from '../utils/prepayer.util';
import CalculatorGuestCard from './CalculatorGuestCard';
import CalculatorGuestForm from './CalculatorGuestForm';
import { CalculatorPrepayerPicker } from './CalculatorPrepayerPicker';

const NO_IDS: string[] = [];

interface CalculatorParticipantSelectorProps {
  groupId?: string | null;
  roster: TMember[];
  titles: TMemberTitle[];
  rosterLoading: boolean;
  selectedIds: string[];
  noWaterIds?: string[];
  totalCount: number;
  maleCount: number;
  femaleCount: number;
  onToggle: (id: string) => void;
  onToggleWater?: (id: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  guests: TParticipant[];
  onAddGuest: (name: string, gender: Gender, source: GuestSource) => void;
  onToggleGuestSource?: (id: string) => void;
  onUpdateGuest: (id: string, patch: Partial<Pick<TParticipant, 'name' | 'gender' | 'guest_source'>>) => void;
  onRemoveGuest: (id: string) => void;
  onNavigateRoster?: () => void;
  prepayer: TPrepayerResolution;
  onSelectPrepayer: (memberId: string) => void;
}

export default function CalculatorParticipantSelector({
  groupId,
  roster,
  titles,
  rosterLoading,
  selectedIds,
  noWaterIds = NO_IDS,
  totalCount,
  maleCount,
  femaleCount,
  onToggle,
  onToggleWater,
  onSelectAll,
  onClearAll,
  guests,
  onAddGuest,
  onToggleGuestSource,
  onUpdateGuest,
  onRemoveGuest,
  onNavigateRoster,
  prepayer,
  onSelectPrepayer,
}: CalculatorParticipantSelectorProps) {
  const selected: Set<string> = useMemo(() => new Set(selectedIds), [selectedIds]);
  const titlesById: Map<string, TMemberTitle> = useMemo(() => new Map(titles.map((t) => [t.id, t])), [titles]);

  return (
    <div className="rounded-2xl bg-white p-3.5 sm:p-6 shadow-sm border border-gray-100 flex flex-col gap-4 sm:gap-5">
      {/* Section Header */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[#d1fae5] text-xs font-bold text-[#047857]">
            2
          </span>
          <div>
            <h2 className="text-base font-bold text-gray-900 tracking-tight">Danh sách người chơi hôm nay</h2>
            <p className="text-xs text-gray-500">Chọn thành viên cố định đi đánh và thêm người chơi vãng lai (nếu có)</p>
          </div>
        </div>

        {/* Summary Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="rounded-full bg-[#0f172a] px-3 py-0.5 text-xs font-bold text-white shadow-xs">{totalCount} người</span>
          <span className="rounded-full bg-[#dbeafe] px-2.5 py-0.5 text-xs font-bold text-[#1d4ed8]">{maleCount} Nam</span>
          <span className="rounded-full bg-[#fce7f3] px-2.5 py-0.5 text-xs font-bold text-[#db2777]">{femaleCount} Nữ</span>
        </div>
      </div>

      {/* Thành viên cố định CLB */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-[#059669]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-800">THÀNH VIÊN CỦA NHÓM</span>
            {onNavigateRoster && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={onNavigateRoster}
                className="h-auto gap-1 px-1 py-0.5 text-xs font-medium text-[#059669]"
              >
                <Edit3 className="size-3" aria-hidden />
                Quản lý thành viên
              </Button>
            )}
          </div>
          {groupId && roster.length > 0 ? (
            <div className="flex items-center gap-1 text-xs font-medium text-gray-600">
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onSelectAll}
                className="h-8 px-2 text-xs font-medium text-gray-600 hover:text-emerald-700 sm:h-7"
              >
                Chọn tất cả
              </Button>
              <span className="text-gray-300">•</span>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={onClearAll}
                className="h-8 px-2 text-xs font-medium text-gray-600 hover:text-gray-900 sm:h-7"
              >
                Bỏ chọn hết
              </Button>
            </div>
          ) : null}
        </div>

        {!groupId ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center gap-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/60">
            <div className="flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <Users className="size-5" />
            </div>
            <p className="text-sm font-semibold text-gray-800">Chưa chọn nhóm</p>
            <p className="text-xs text-gray-500 max-w-sm">
              Vui lòng chọn nhóm ở <strong>Bước 1</strong> để tải danh sách thành viên của nhóm.
            </p>
          </div>
        ) : rosterLoading ? (
          <p className="py-4 text-center text-xs text-gray-400">Đang tải danh sách thành viên...</p>
        ) : roster.length === 0 ? (
          <p className="py-4 text-center text-xs text-gray-400">
            Nhóm này chưa có thành viên cố định.{' '}
            {onNavigateRoster && (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={onNavigateRoster}
                className="h-auto p-0 text-xs font-semibold text-emerald-600 underline"
              >
                Thêm ở Cài đặt › Nhóm chơi
              </Button>
            )}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {roster.map((member) => {
              const checked = selected.has(member.id);
              const isMale = member.gender === 'MALE';
              const drinksWater = !noWaterIds.includes(member.id);
              const memberRole = member.title_id ? titlesById.get(member.title_id) : undefined;
              return (
                <label
                  key={member.id}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-all shadow-2xs',
                    checked
                      ? isMale
                        ? 'border-[#93c5fd] bg-[#f0f9ff]'
                        : 'border-[#f9a8d4] bg-[#fdf2f8]'
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => onToggle(member.id)}
                      className={cn(
                        'rounded',
                        checked
                          ? isMale
                            ? 'border-blue-500 bg-blue-600 text-white'
                            : 'border-pink-500 bg-pink-600 text-white'
                          : 'border-gray-300',
                      )}
                    />
                    <span className={cn('truncate text-sm font-semibold', checked ? 'text-gray-900' : 'text-gray-600')}>
                      {member.name}
                    </span>
                    <RoleBadge name={memberRole?.name} color={memberRole?.color} icon={memberRole?.icon} />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {checked && onToggleWater && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onToggleWater(member.id);
                        }}
                        title={
                          drinksWater
                            ? 'Đang tính tiền nước (bấm để miễn tiền nước)'
                            : 'Không tính tiền nước (bấm để tính tiền nước)'
                        }
                        className={cn(
                          'flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold border transition-all',
                          drinksWater
                            ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100 shadow-2xs'
                            : 'bg-gray-100 text-gray-400 border-dashed border-gray-300 hover:bg-gray-200 line-through',
                        )}
                      >
                        <GlassWater className="size-3" />
                        <span>Nước</span>
                      </button>
                    )}
                    <span
                      className={cn(
                        'flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold',
                        isMale ? 'bg-[#e0f2fe] text-[#0284c7]' : 'bg-[#fce7f3] text-[#db2777]',
                      )}
                    >
                      {isMale ? <Mars className="size-3" /> : <Venus className="size-3" />}
                      {isMale ? 'Nam' : 'Nữ'}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {groupId && !rosterLoading && roster.length > 0 && (
        <CalculatorPrepayerPicker
          roster={roster}
          titlesById={titlesById}
          selectedIds={selectedIds}
          prepayer={prepayer}
          onSelect={onSelectPrepayer}
        />
      )}

      {/* Tuyển người chơi vãng lai hôm nay */}
      <div className="rounded-xl border border-[#fed7aa] bg-[#fffaf0] p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <UserPlus className="size-4 text-[#ea580c] shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#c2410c]">NGƯỜI CHƠI VÃNG LAI</span>
          </div>
          {guests.length > 0 ? (
            <span className="shrink-0 whitespace-nowrap rounded-md border border-[#fed7aa] bg-[#ffedd5] px-2 py-0.5 text-[11px] font-bold text-[#c2410c]">
              {guests.length} vãng lai
            </span>
          ) : null}
        </div>
        <p className="text-[11px] text-gray-500 -mt-1">Tính tiền theo giới tính, như thành viên cố định.</p>

        <CalculatorGuestForm onAdd={onAddGuest} disabled={!groupId} />

        {guests.length > 0 ? (
          <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
            {guests.map((guest, index) => (
              <CalculatorGuestCard
                key={guest.id}
                guest={guest}
                index={index + 1}
                drinksWater={!noWaterIds.includes(guest.id)}
                onToggleSource={onToggleGuestSource ? () => onToggleGuestSource(guest.id) : undefined}
                onToggleWater={onToggleWater ? () => onToggleWater(guest.id) : undefined}
                onRename={(name) => onUpdateGuest(guest.id, { name })}
                onRemove={() => onRemoveGuest(guest.id)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
