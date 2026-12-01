'use client';

import type { AppAbility } from '@/auth';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { TSession, TSessionPlayer } from '@/types/session.type';
import { Can } from '@casl/react';
import { isEmpty, isNull } from 'lodash';
import { Pencil } from 'lucide-react';
import { type ChangeEvent, useState } from 'react';
import { prepayerOf } from '../utils/prepayer.util';

const PREPAYER_LABEL = 'Người đã thanh toán trước';

interface HistoryPrepayerEditorProps {
  bill: TSession;
  /** Mất kết nối cloud thì không cho sửa. */
  cloudOnline: boolean;
  /** Prepayer mới, `null` = "Chưa ghi nhận". */
  onConfirm: (prepayerId: string | null) => void;
}

/** `name (role)` nếu có vai trò, `name (Vãng lai)` nếu là khách, ngược lại chỉ `name` (giống ô chọn ở Calculator). */
function playerOptionLabel(player: Pick<TSessionPlayer, 'name' | 'role' | 'type'>): string {
  if (!isEmpty(player.role)) return `${player.name} (${player.role})`;
  if (player.type === 'GUEST') return `${player.name} (Vãng lai)`;
  return player.name;
}

/**
 * Nút "Sửa" + hộp thoại đổi người đã thanh toán trước của 1 buổi đã lưu.
 * Ẩn với người không có `session:write`; nút bị khóa khi offline.
 */
export function HistoryPrepayerEditor({ bill, cloudOnline, onConfirm }: HistoryPrepayerEditorProps) {
  const [open, setOpen] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>('');
  const selectId: string = `history-prepayer-${bill.id}`;
  const hasPrepayer: boolean = !isNull(prepayerOf(bill));

  const handleOpen = (): void => {
    // Prepayer trỏ tới người không còn trong buổi thì coi như "Chưa ghi nhận".
    const current: string | null = bill.prepayer_id;
    setDraft(current && bill.session_players.some((p: TSessionPlayer) => p.player_id === current) ? current : '');
    setOpen(true);
  };

  return (
    <Can<AppAbility> I="session:write" a="App">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleOpen}
        disabled={!cloudOnline}
        aria-label="Sửa người đã thanh toán trước"
        className="h-9 min-w-11 shrink-0 gap-1.5 border border-transparent px-2.5 text-xs font-medium text-gray-600 hover:border-gray-200 hover:bg-white/80 hover:text-gray-900"
      >
        <Pencil className="size-3.5" aria-hidden />
        {hasPrepayer ? 'Đổi' : 'Chọn'}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{PREPAYER_LABEL}</AlertDialogTitle>
            <AlertDialogDescription>Chọn người đã bỏ tiền trả trước tiền sân và tiền cầu cho buổi này.</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-2">
            <label htmlFor={selectId} className="text-xs font-semibold text-gray-700">
              Thành viên trong buổi
            </label>
            <NativeSelect
              id={selectId}
              value={draft}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setDraft(e.target.value)}
              className="w-full [&_select]:h-11 [&_select]:bg-white [&_select]:border-gray-200 [&_select]:rounded-lg [&_select]:font-semibold"
            >
              <NativeSelectOption value="">Chưa ghi nhận</NativeSelectOption>
              {bill.session_players.map((player: TSessionPlayer) => (
                <NativeSelectOption key={player.player_id} value={player.player_id}>
                  {playerOptionLabel(player)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-10">Hủy</AlertDialogCancel>
            <AlertDialogAction
              className="h-10"
              disabled={!cloudOnline}
              onClick={() => {
                onConfirm(draft || null);
                setOpen(false);
              }}
            >
              Lưu
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Can>
  );
}
