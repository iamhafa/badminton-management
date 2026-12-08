'use client';

import { asSession, useAppAbility } from '@/auth';
import LoadingState from '@/components/common/LoadingState';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { useQueryCourts } from '@/hook/use-query-court';
import { useQueryGroups } from '@/hook/use-query-group';
import { useQueryMemberTitles } from '@/hook/use-query-member-title';
import { useMutateSaveSession } from '@/hook/use-query-session';
import { useQueryShuttlecocks } from '@/hook/use-query-shuttlecock';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TGroup } from '@/types/group.type';
import type { TParticipant } from '@/types/player.type';
import type { TSessionDraft, TSessionInput } from '@/types/session.type';
import { errorMessage } from '@/utils/error.util';
import { formatVND } from '@/utils/format.util';
import { isEmpty } from 'lodash';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { useIsClient } from 'usehooks-ts';
import CalculatorBillSummaryCard from './components/CalculatorBillSummaryCard';
import CalculatorParticipantSelector from './components/CalculatorParticipantSelector';
import CalculatorSessionCostForm from './components/CalculatorSessionCostForm';
import { useCalculator } from './hook/use-calculator';
import { isPrepayerBlockingSave } from './utils/prepayer.util';

export default function CalculatorPage() {
  const router = useRouter();
  const hydrated: boolean = useIsClient();
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');

  const ability = useAppAbility();
  const canCreateGroup: boolean = ability.can('create', 'Group');
  const { data: allGroups, isPending: loadingGroups } = useQueryGroups();
  // Chỉ liệt kê nhóm mà chức danh của tài khoản trong nhóm đó có `session:write`.
  const groups: TGroup[] = useMemo(
    () => allGroups.filter((g: TGroup) => ability.can('create', asSession({ group_id: g.id }))),
    [allGroups, ability],
  );
  const { data: courts, isPending: loadingCourts } = useQueryCourts();
  const { data: shuttlecocks, isPending: loadingShuttlecocks } = useQueryShuttlecocks();
  const { data: titles, isPending: loadingTitles } = useQueryMemberTitles();
  const { mutateAsync: saveSession } = useMutateSaveSession();
  const loading: boolean = loadingGroups || loadingCourts || loadingShuttlecocks || loadingTitles;

  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  // Toast "Hoàn tác" của các lần xoá vãng lai còn hiện: đóng khi đổi nhóm hoặc lưu để không khôi phục nhầm.
  const undoToastIds = useRef<string[]>([]);

  const selectedGroup: TGroup | undefined = useMemo(
    () => groups.find((group: TGroup) => group.id === selectedGroupId),
    [groups, selectedGroupId],
  );

  const {
    input,
    setInput,
    roster,
    participants,
    hasSelection,
    selectedIds,
    noWaterIds,
    toggleWater,
    toggleMember,
    selectAllMembers,
    clearAllMembers,
    guests,
    addGuest,
    toggleGuestSource,
    updateGuest,
    removeGuest,
    restoreGuest,
    bill,
    prepayer,
    selectPrepayer,
    counts,
    reset,
    waterEnabled,
    setWaterEnabled,
  } = useCalculator(selectedGroup, courts, shuttlecocks, titles);

  async function handleGroupChange(groupId: string): Promise<void> {
    if (groupId === selectedGroupId) return;
    if (hasSelection) {
      const nextName = groups.find((g) => g.id === groupId)?.name ?? 'Bỏ chọn nhóm';
      const ok = await confirm({
        title: `Chuyển sang nhóm "${nextName}"?`,
        description: 'Danh sách người chơi và vãng lai đã chọn của nhóm hiện tại sẽ bị xóa.',
        confirmLabel: 'Chuyển nhóm',
      });
      if (!ok) return;
    }
    closeUndoToasts();
    setSelectedGroupId(groupId);
  }

  function closeUndoToasts(): void {
    undoToastIds.current.forEach((id: string) => toast.close(id));
    undoToastIds.current = [];
  }

  function handleRemoveGuest(id: string): void {
    const index: number = guests.findIndex((g: TParticipant) => g.id === id);
    if (index < 0) return;
    const guest: TParticipant = guests[index];
    const drinksWater: boolean = !noWaterIds.includes(id);
    removeGuest(id);
    const label: string = isEmpty(guest.name.trim()) ? 'vãng lai' : guest.name;
    const toastId: string = toast.add({
      title: `Đã xoá ${label}`,
      actionProps: {
        children: 'Hoàn tác',
        onClick: () => {
          restoreGuest(guest, index, drinksWater);
          toast.close(toastId);
        },
      },
      onClose: () => {
        undoToastIds.current = undoToastIds.current.filter((x: string) => x !== toastId);
      },
    });
    undoToastIds.current = [...undoToastIds.current, toastId];
  }

  async function handleSaveSession(draft: TSessionDraft): Promise<void> {
    if (!cloudOnline) {
      toast.add({ type: 'info', title: 'Chưa kết nối Cloud nên chưa lưu được.' });
      return;
    }
    try {
      await saveSession(draft);
      toast.add({ type: 'success', title: 'Đã lưu buổi chơi vào Lịch sử' });
      closeUndoToasts();
      reset();
    } catch (err) {
      toast.add({
        type: 'error',
        title: `Không thể lưu lên Cloud: ${errorMessage(err)}`,
        priority: 'high',
      });
    }
  }

  const saveBlockedReason: string = !bill.group_id
    ? 'Chưa chọn nhóm'
    : !bill.court_id
      ? 'Chọn sân chơi trước khi lưu'
      : !bill.shuttlecock_id
        ? 'Chọn loại cầu trước khi lưu'
        : isPrepayerBlockingSave(prepayer)
          ? 'Trưởng nhóm không có trong danh sách hôm nay. Bấm Đổi để chọn người trả.'
          : guests.some((g: TParticipant) => isEmpty(g.name.trim()))
            ? 'Nhập tên cho tất cả người vãng lai trước khi lưu'
            : waterEnabled && bill.water_fee <= 0
              ? 'Nhập số tiền nước trước khi lưu'
              : '';

  if (!hydrated || !input.iso_date) {
    return <LoadingState />;
  }

  if (!loading && isEmpty(groups)) {
    return (
      <Card className="mx-auto mt-6 max-w-md">
        <CardHeader>
          <CardTitle>Chưa có nhóm nào để tính tiền</CardTitle>
          <CardDescription>
            {canCreateGroup
              ? 'Chưa có nhóm nào. Tạo nhóm ở Cài đặt để bắt đầu tính tiền.'
              : 'Tài khoản của bạn chưa có quyền tạo buổi chơi trong nhóm nào. Liên hệ Trưởng nhóm để được cấp quyền.'}
          </CardDescription>
        </CardHeader>
        {canCreateGroup && (
          <CardContent>
            <Link href="/settings/group" className="text-sm font-semibold text-[#059669] underline">
              Đến Cài đặt nhóm
            </Link>
          </CardContent>
        )}
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 pb-20 lg:grid-cols-[minmax(0,1fr)_380px] lg:pb-0">
      <div className="flex flex-col gap-4">
        <CalculatorSessionCostForm
          input={input}
          onChange={(patch) => setInput((prev: TSessionInput) => ({ ...prev, ...patch }))}
          participants={participants}
          groups={groups}
          courts={courts}
          shuttlecocks={shuttlecocks}
          onGroupChange={handleGroupChange}
          waterEnabled={waterEnabled}
          onWaterEnabledChange={setWaterEnabled}
        />
        <CalculatorParticipantSelector
          groupId={input.group_id}
          roster={roster}
          titles={titles}
          rosterLoading={loading}
          selectedIds={selectedIds}
          noWaterIds={noWaterIds}
          totalCount={counts.totalCount}
          maleCount={counts.maleCount}
          femaleCount={counts.femaleCount}
          onToggle={toggleMember}
          onToggleWater={waterEnabled ? toggleWater : undefined}
          onSelectAll={selectAllMembers}
          onClearAll={clearAllMembers}
          prepayer={prepayer}
          onSelectPrepayer={selectPrepayer}
          guests={guests}
          onAddGuest={addGuest}
          onToggleGuestSource={toggleGuestSource}
          onUpdateGuest={updateGuest}
          onRemoveGuest={handleRemoveGuest}
          onNavigateRoster={() =>
            selectedGroupId ? router.push(`/settings/group/${selectedGroupId}`) : router.push('/settings/group')
          }
        />
      </div>
      <div id="bill-summary" className="scroll-mt-16">
        <CalculatorBillSummaryCard
          bill={bill}
          onSave={() => handleSaveSession(bill)}
          cloudOnline={cloudOnline}
          saveBlockedReason={saveBlockedReason}
        />
      </div>
      {/* Thanh tóm tắt nhanh trên điện thoại để nhảy xuống kết quả & lưu ngay */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-emerald-200 bg-white/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
        <div className="flex min-w-0 flex-col">
          <span className="text-[11px] font-medium text-gray-500">Tổng cộng · {counts.totalCount} người</span>
          <span className="truncate text-base font-bold text-[#059669]">{formatVND(bill.total_cost)}</span>
        </div>
        <a
          href="#bill-summary"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#059669] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#047857] active:bg-[#065f46]"
        >
          Xem kết quả
        </a>
      </div>
    </div>
  );
}
