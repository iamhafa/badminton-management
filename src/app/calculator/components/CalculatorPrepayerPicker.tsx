'use client';

import RoleBadge from '@/components/common/RoleBadge';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { TMember } from '@/types/player.type';
import type { TMemberTitle } from '@/types/member-title.type';
import { cn } from 'cn';
import { isNull, isUndefined } from 'lodash';
import { Pencil, Wallet, X } from 'lucide-react';
import { useId, useMemo } from 'react';
import { useBoolean } from 'usehooks-ts';
import type { TPrepayerResolution } from '../utils/prepayer.util';

interface CalculatorPrepayerPickerProps {
  /** Thành viên cố định của nhóm, theo thứ tự lưới thành viên. */
  roster: TMember[];
  titlesById: Map<string, TMemberTitle>;
  /** Id thành viên đang được tích chơi hôm nay. */
  selectedIds: string[];
  prepayer: TPrepayerResolution;
  onSelect: (memberId: string) => void;
}

export function CalculatorPrepayerPicker({ roster, titlesById, selectedIds, prepayer, onSelect }: CalculatorPrepayerPickerProps) {
  const { value: expanded, setTrue: expand, setFalse: collapse } = useBoolean(false);
  const uid: string = useId();
  const selected: Set<string> = useMemo(() => new Set(selectedIds), [selectedIds]);
  const candidate = useMemo(
    () => (isNull(prepayer.candidateId) ? undefined : roster.find((m) => m.id === prepayer.candidateId)),
    [roster, prepayer.candidateId],
  );
  const candidateRole = candidate?.title_id ? titlesById.get(candidate.title_id) : undefined;

  const handleSelect = (memberId: string) => {
    onSelect(memberId);
    collapse();
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
        <div className="flex items-center gap-2">
          <Wallet className="size-4 text-[#059669]" aria-hidden="true" />
          <span id={`${uid}-title`} className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
            NGƯỜI TRẢ SÂN & CẦU
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={expanded ? collapse : expand}
          aria-expanded={expanded}
          aria-controls={`${uid}-group`}
          className={cn(
            'relative h-7 gap-1 px-2 text-xs font-semibold',
            "after:absolute after:-inset-2 after:content-['']",
            expanded
              ? 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-100',
          )}
        >
          {expanded ? <X className="size-3.5" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}
          {expanded ? 'Huỷ' : 'Đổi'}
        </Button>
      </div>

      {expanded ? (
        <RadioGroup
          id={`${uid}-group`}
          aria-labelledby={`${uid}-title`}
          value={prepayer.candidateId ?? ''}
          onValueChange={(value) => handleSelect(value as string)}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          {roster.map((member) => {
            const isCurrent = member.id === prepayer.candidateId;
            const playing = selected.has(member.id);
            const role = member.title_id ? titlesById.get(member.title_id) : undefined;
            const itemId = `${uid}-${member.id}`;
            return (
              <label
                key={member.id}
                htmlFor={itemId}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 shadow-2xs transition-all',
                  'has-focus-visible:ring-2 has-focus-visible:ring-emerald-500',
                  playing ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
                  isCurrent ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white',
                  playing && !isCurrent && 'hover:border-gray-300',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <RadioGroupItem
                    id={itemId}
                    value={member.id}
                    disabled={!playing}
                    onClick={() => {
                      if (isCurrent) handleSelect(member.id);
                    }}
                    className="data-checked:border-emerald-600 data-checked:bg-emerald-600 focus-visible:border-emerald-600 focus-visible:ring-emerald-500/30"
                  />
                  <span className="wrap-break-word text-sm font-semibold text-gray-900">{member.name}</span>
                  <RoleBadge name={role?.name} color={role?.color} icon={role?.icon} />
                </div>
                {playing ? null : <span className="shrink-0 text-[11px] font-medium text-gray-500">Không chơi hôm nay</span>}
              </label>
            );
          })}
        </RadioGroup>
      ) : isUndefined(candidate) ? (
        <div className="flex min-h-11 items-center rounded-xl border border-dashed border-gray-300 bg-white px-3 py-2.5 text-xs text-gray-500">
          Chưa chọn · Bấm Đổi để chọn
        </div>
      ) : (
        <>
          <div
            className={cn(
              'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 shadow-2xs',
              prepayer.isParticipating ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white opacity-60',
            )}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <span className="wrap-break-word text-sm font-semibold text-gray-900">{candidate.name}</span>
              <RoleBadge name={candidateRole?.name} color={candidateRole?.color} icon={candidateRole?.icon} />
            </div>
            {prepayer.isParticipating ? (
              <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Đã trả trước
              </span>
            ) : null}
          </div>
          {prepayer.isParticipating ? (
            <p className="text-[11px] text-gray-600">
              Người này đã đặt và trả trước tiền sân, tiền cầu. Phần tiền chơi của họ tự được tính là đã trả, những người còn lại
              chuyển khoản cho họ.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

export default CalculatorPrepayerPicker;
