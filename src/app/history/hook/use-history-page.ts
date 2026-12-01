'use client';

import { toast } from '@/components/ui/toast';
import { useQueryGroups } from '@/hook/use-query-group';
import {
  useMutateDeleteSession,
  useMutateUpdatePayments,
  useMutateUpdateSessionPrepayer,
  useQuerySessions,
  useQueryUnsettledSessions,
} from '@/hook/use-query-session';
import { confirm } from '@/stores/confirm.store';
import { ConnectionState, useConnectionStore } from '@/stores/connection.store';
import type { TPaymentMethod, TSession } from '@/types/session.type';
import { buildSessionTitle, nowIso } from '@/utils/date.util';
import { errorMessage } from '@/utils/error.util';
import { formatVND } from '@/utils/format.util';
import { useMemo, useState } from 'react';
import { ALL_GROUPS, buildGroupFilterOptions, filterSessionsByGroup, sessionGroupName } from '../utils/filter.util';
import { groupSessionsByMonth } from '../utils/month.util';
import { unpaidPlayerIds } from '../utils/payment.util';

/** State và thao tác của trang Lịch sử. `page.tsx` chỉ lo hiển thị. */
export function useHistoryPage() {
  const cloudOnline: boolean = useConnectionStore((state: ConnectionState) => state.cloudStatus === 'online');

  const { data: sessions, isFetching: sessionsLoading, error: sessionsError, refetch: refetchSessions } = useQuerySessions();
  const {
    data: unsettled,
    isFetching: unsettledLoading,
    error: unsettledError,
    refetch: refetchUnsettled,
  } = useQueryUnsettledSessions();
  const { data: groups, isFetching: groupsLoading, error: groupsError, refetch: refetchGroups } = useQueryGroups();
  const { mutateAsync: deleteSession } = useMutateDeleteSession();
  const { mutateAsync: updatePayments } = useMutateUpdatePayments();
  const { mutateAsync: updatePrepayer } = useMutateUpdateSessionPrepayer();

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<string>(ALL_GROUPS);
  const [unsettledOnly, setUnsettledOnly] = useState(false);

  // Danh sách chưa thu đủ được tải lại sau mỗi lần đánh dấu, nên chỉ báo đang tải khi đang xem danh sách đó.
  const loading: boolean = sessionsLoading || groupsLoading || (unsettledOnly && unsettledLoading);
  const loadError = sessionsError ?? unsettledError ?? groupsError;
  const error: string | null = loadError ? `Không tải được lịch sử: ${errorMessage(loadError)}` : null;

  const filterOptions = useMemo(() => buildGroupFilterOptions(sessions, groups), [sessions, groups]);
  const groupSessions = useMemo(() => filterSessionsByGroup(sessions, groupFilter), [sessions, groupFilter]);
  const unsettledSessions = useMemo(() => filterSessionsByGroup(unsettled, groupFilter), [unsettled, groupFilter]);
  const visibleSessions: TSession[] = unsettledOnly ? unsettledSessions : groupSessions;
  const months = useMemo(() => groupSessionsByMonth(visibleSessions), [visibleSessions]);

  function groupNameOf(session: TSession): string {
    return sessionGroupName(session, groups);
  }

  function refresh(): void {
    void refetchSessions();
    void refetchUnsettled();
    void refetchGroups();
  }

  /**
   * Ghi thay đổi chuyển tiền (`null` = bỏ đánh dấu). `paidAt` bỏ trống = giờ hiện tại.
   * Giao diện đổi ngay; lỗi thì báo và trả lại như cũ. Trả về false nếu lưu thất bại.
   */
  async function savePayments(
    sessionId: string,
    playerIds: string[],
    method: TPaymentMethod | null,
    paidAt?: string,
  ): Promise<boolean> {
    try {
      await updatePayments({ sessionId, playerIds, method, paidAt: paidAt ?? nowIso() });
      return true;
    } catch (err) {
      toast.add({ type: 'error', title: `Không lưu được trạng thái chuyển tiền: ${errorMessage(err)}`, priority: 'high' });
      return false;
    }
  }

  /**
   * Đánh dấu / bỏ đánh dấu 1 người (mọi khoản thu đều là chuyển khoản).
   * Lưu xong hiện thông báo kèm nút "Hoàn tác" (trả về đúng hình thức và giờ thu cũ) để sửa khi bấm nhầm.
   * Các thông báo dùng chung 1 id nên chỉ còn thông báo của lần bấm gần nhất.
   */
  async function setPayment(session: TSession, playerId: string, paid: boolean): Promise<void> {
    const sessionId = session.id;
    const player = session.session_players.find((p) => p.player_id === playerId);
    if (!sessionId || !player) return;
    const prevMethod = player.paid_method;
    const prevPaidAt = player.paid_at ?? undefined;
    if (!(await savePayments(sessionId, [playerId], paid ? 'TRANSFER' : null))) return;
    const verb = player.rounded_payable < 0 ? 'đã hoàn' : 'đã thu';
    toast.add({
      id: 'payment-undo',
      type: 'success',
      title: paid ? `${player.name} ${verb}` : `Đã bỏ đánh dấu ${player.name}`,
      timeout: 5000,
      actionProps: {
        children: 'Hoàn tác',
        onClick: () => {
          toast.close('payment-undo');
          void savePayments(sessionId, [playerId], prevMethod, prevPaidAt);
        },
      },
    });
  }

  async function markAllPaid(session: TSession): Promise<void> {
    if (!session.id) return;
    const playerIds = unpaidPlayerIds(session);
    const count = playerIds.length;
    if (count === 0) return;
    const ok = await confirm({
      title: 'Đánh dấu tất cả đã thu?',
      description: `${count} người còn lại của buổi "${buildSessionTitle(session.iso_date)}" sẽ được đánh dấu đã thu (chuyển khoản). Bạn vẫn có thể bỏ đánh dấu từng người sau.`,
      confirmLabel: 'Đánh dấu',
    });
    if (!ok) return;
    if (await savePayments(session.id, playerIds, 'TRANSFER'))
      toast.add({ type: 'success', title: `Đã đánh dấu ${count} người đã thu.` });
  }

  /**
   * Sửa người đã thanh toán trước của 1 buổi (`null` = "Chưa ghi nhận").
   * Chỉ đổi `prepayer_id`, không đụng tới đánh dấu chuyển tiền. Giao diện đổi ngay;
   * lỗi thì hook trả lại giá trị cũ và ở đây báo lỗi. Trả về false nếu lưu thất bại.
   */
  async function updateSessionPrepayer(session: TSession, prepayerId: string | null): Promise<boolean> {
    if (!session.id) return false;
    try {
      await updatePrepayer({ sessionId: session.id, prepayerId });
      return true;
    } catch (err) {
      toast.add({
        type: 'error',
        title: `Không lưu được người đã thanh toán trước: ${errorMessage(err)}`,
        priority: 'high',
      });
      return false;
    }
  }

  async function removeSession(session: TSession): Promise<void> {
    if (!session.id) return;
    const ok = await confirm({
      title: 'Xóa buổi chơi này?',
      description: `Buổi "${buildSessionTitle(session.iso_date)}" (${session.session_players.length} người, ${formatVND(session.total_cost)}) sẽ bị xóa vĩnh viễn khỏi lịch sử.`,
      confirmLabel: 'Xóa',
      destructive: true,
    });
    if (!ok) return;
    setDeletingId(session.id);
    try {
      await deleteSession(session.id);
      toast.add({ type: 'success', title: `Đã xóa buổi ${buildSessionTitle(session.iso_date)}.` });
    } catch (err) {
      toast.add({ type: 'error', title: `Xóa thất bại: ${errorMessage(err)}`, priority: 'high' });
    } finally {
      setDeletingId(null);
    }
  }

  return {
    cloudOnline,
    loading,
    error,
    totalCount: sessions.length,
    visibleCount: visibleSessions.length,
    unsettledCount: unsettledSessions.length,
    months,
    filterOptions,
    groupFilter,
    setGroupFilter,
    unsettledOnly,
    toggleUnsettledOnly: () => setUnsettledOnly((v) => !v),
    expandedId,
    setExpandedId,
    deletingId,
    groupNameOf,
    refresh,
    setPayment,
    markAllPaid,
    updateSessionPrepayer,
    removeSession,
  };
}
