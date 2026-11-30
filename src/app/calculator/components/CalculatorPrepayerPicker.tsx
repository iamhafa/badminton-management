'use client';

import RoleBadge from '@/components/common/RoleBadge';
import type { TMember } from '@/types/player.type';
import type { TRole } from '@/types/role.type';
import { cn } from 'cn';
import { isNull, isUndefined } from 'lodash';
import { Pencil, Wallet, X } from 'lucide-react';
import { useId, useMemo } from 'react';
import { useBoolean } from 'usehooks-ts';
import type { TPrepayerResolution } from '../utils/prepayer';

interface CalculatorPrepayerPickerProps {
  /** Thành viên cố định của nhóm, theo thứ tự lưới thành viên. */
  roster: TMember[];
  rolesById: Map<string, TRole>;
  /** Id thành viên đang được tích chơi hôm nay. */
  selectedIds: string[];
  prepayer: TPrepayerResolution;
  onSelect: (memberId: string) => void;
}

export function CalculatorPrepayerPicker({ roster, rolesById, selectedIds, prepayer, onSelect }: CalculatorPrepayerPickerProps) {
  const { value: expanded, setTrue: expand, setFalse: collapse } = useBoolean(false);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const groupId = `${baseId}-group`;

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const candidate = useMemo(
    () => (isNull(prepayer.candidateId) ? undefined : roster.find((m) => m.id === prepayer.candidateId)),
    [roster, prepayer.candidateId],
  );
  const candidateRole = candidate?.role_id ? rolesById.get(candidate.role_id) : undefined;

  const handleSelect = (memberId: string) => {
    onSelect(memberId);
    collapse();
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
        <div className="flex items-center gap-2">
          <Wallet className="size-4 text-[#059669]" aria-hidden="true" />
          <span id={titleId} className="text-[11px] font-bold uppercase tracking-wider text-gray-800">
            NGƯỜI TRẢ SÂN & CẦU
          </span>
        </div>
        <button
          type="button"
          onClick={expanded ? collapse : expand}
          aria-expanded={expanded}
          aria-controls={groupId}
          className={cn(
            'relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-semibold transition-colors',
            "after:absolute after:-inset-2 after:content-['']",
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1',
            expanded
              ? 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-100',
          )}
        >
          {expanded ? <X className="size-3.5" aria-hidden="true" /> : <Pencil className="size-3.5" aria-hidden="true" />}
          {expanded ? 'Huỷ' : 'Đổi'}
        </button>
      </div>

      {expanded ? (
        <div id={groupId} role="radiogroup" aria-labelledby={titleId} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {roster.map((member) => {
            const isCurrent = member.id === prepayer.candidateId;
            const playing = selected.has(member.id);
            const role = member.role_id ? rolesById.get(member.role_id) : undefined;
            return (
              <label
                key={member.id}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition-all shadow-2xs',
                  'has-focus-visible:ring-2 has-focus-visible:ring-emerald-500',
                  playing ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
                  isCurrent ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white',
                  playing && !isCurrent && 'hover:border-gray-300',
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="radio"
                    name="calculator-prepayer"
                    value={member.id}
                    checked={isCurrent}
                    disabled={!playing}
                    onChange={() => handleSelect(member.id)}
                    onClick={() => {
                      if (isCurrent) handleSelect(member.id);
                    }}
                    className="size-4 shrink-0 accent-emerald-600"
                  />
                  <span className="wrap-break-word text-sm font-semibold text-gray-900">{member.name}</span>
                  <RoleBadge name={role?.name} color={role?.color} icon={role?.icon} />
                </div>
                {playing ? null : <span className="shrink-0 text-[10px] font-medium text-gray-500">Không chơi hôm nay</span>}
              </label>
            );
          })}
        </div>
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
                Trả trước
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
