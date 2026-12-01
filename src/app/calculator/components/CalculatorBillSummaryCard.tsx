'use client';

import RoleBadge from '@/components/common/RoleBadge';
import { Button } from '@/components/ui/button';
import type { TSessionDraft } from '@/types/session.type';
import { buildSessionTitle } from '@/utils/date.util';
import { describePayable, formatVND } from '@/utils/format.util';
import { countPlayers, sumRoundedPayable } from '@/utils/session.util';
import { cn } from 'cn';
import { isUndefined, partition } from 'lodash';
import { CalendarDays, Clock, GlassWater, LoaderCircle, MapPin, Save, UserPlus, UsersRound, Wallet } from 'lucide-react';
import { useBoolean } from 'usehooks-ts';

type TSessionPlayerDraft = TSessionDraft['session_players'][number];

interface CalculatorBillSummaryCardProps {
  bill: TSessionDraft;
  onSave: () => Promise<void>;
  cloudOnline: boolean;
  /** Lý do chưa được lưu (VD: chưa chọn sân). Có giá trị thì nút Lưu bị khóa. */
  saveBlockedReason?: string;
}

export default function CalculatorBillSummaryCard({
  bill,
  onSave,
  cloudOnline,
  saveBlockedReason,
}: CalculatorBillSummaryCardProps) {
  const { value: saving, setTrue: startSaving, setFalse: stopSaving } = useBoolean(false);

  const players = bill.session_players;
  const { totalCount, maleCount, femaleCount } = countPlayers(players);
  const hasPlayers: boolean = totalCount > 0;
  // Người đã trả trước sân + cầu: không đóng thêm, thu lại tiền của những người còn lại
  const prepayer: TSessionPlayerDraft | undefined = players.find((p) => p.player_id === bill.prepayer_id);
  const others: TSessionPlayerDraft[] = prepayer ? players.filter((p) => p.player_id !== prepayer.player_id) : players;
  const collected: number = sumRoundedPayable(others);
  const prepayerReceives: number = collected;
  const prepayerPayerCount: number = others.filter((p) => p.rounded_payable > 0).length;
  // Tách vãng lai thành nhóm riêng ở cuối danh sách để dễ phân biệt với thành viên cố định
  const [guests, regulars] = partition(players, (p: TSessionPlayerDraft) => p.type === 'GUEST');
  const avgPerPerson: number = hasPlayers ? Math.round(bill.total_cost / totalCount) : 0;
  const isCapInEffect: boolean = maleCount > 0 && femaleCount > 0 && bill.rounded_female_unit < bill.rounded_male_unit;
  const canSave: boolean = hasPlayers && !saving && cloudOnline && !saveBlockedReason;

  async function handleSave() {
    if (!canSave) return;
    startSaving();
    try {
      await onSave();
    } finally {
      stopSaving();
    }
  }

  return (
    <div className="lg:sticky lg:top-20 flex flex-col overflow-hidden rounded-2xl shadow-lg border border-gray-200/80 bg-white">
      {/* Top Dark Header Card */}
      <div className="bg-[#0e241c] p-4 sm:p-5 text-white flex flex-col gap-3.5">
        {/* Header tag + hours */}
        <div className="flex items-center justify-between">
          <span className="rounded-full uppercase bg-[#0d3b2f] px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#34d399] border border-[#165c49]">
            Bảng tính chi tiết
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-[#0d3b2f] px-2.5 py-1 text-[11px] font-semibold text-[#34d399] border border-[#165c49]">
            <Clock className="size-3" />
            {bill.hours_played} tiếng
          </span>
        </div>

        {/* Date + group + court */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-gray-200">
            <CalendarDays className="size-4 shrink-0 text-[#34d399]" />
            <span>{buildSessionTitle(bill.iso_date) || 'Chưa chọn ngày'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
            <span className="flex items-center gap-1.5">
              <UsersRound className="size-3.5 shrink-0 text-[#34d399]" />
              {bill.group_name || 'Chưa chọn nhóm'}
            </span>
            <span className={cn('flex items-center gap-1.5', !bill.court_name && 'text-amber-400')}>
              <MapPin className="size-3.5 shrink-0 text-[#34d399]" />
              {bill.court_name || 'Chưa chọn sân'}
            </span>
          </div>
        </div>

        {/* Total cost + Average */}
        <div className="flex items-baseline justify-between pt-0.5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Tổng chi phí buổi chơi</div>
            <div className="text-3xl font-black tracking-tight text-white mt-0.5">{formatVND(bill.total_cost)}</div>
          </div>
          {hasPlayers && (
            <div className="text-right">
              <div className="text-[10px] font-medium text-gray-400">Trung bình / người</div>
              <div className="text-base font-bold text-[#34d399] mt-0.5">{formatVND(avgPerPerson)}</div>
            </div>
          )}
        </div>

        {/* 3 Cost boxes */}
        <div className={`grid gap-1.5 sm:gap-2 pt-1 ${bill.water_fee > 0 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
          <div className="flex flex-col items-center justify-center rounded-lg bg-[#16382c] px-1.5 sm:px-2 py-2 text-center border border-[#204a3c]">
            <span className="text-[11px] text-emerald-100/80 leading-tight">Tiền sân ({bill.hours_played}h)</span>
            <span className="text-xs font-bold text-white mt-0.5">{formatVND(bill.court_fee)}</span>
          </div>
          <div className="flex flex-col items-center justify-center rounded-lg bg-[#16382c] px-1.5 sm:px-2 py-2 text-center border border-[#204a3c]">
            <span className="text-[11px] text-emerald-100/80 leading-tight truncate w-full">
              {bill.shuttle_brand || 'Cầu'} ({bill.shuttles_used}q)
            </span>
            <span className="text-xs font-bold text-[#facc15] mt-0.5">{formatVND(bill.shuttle_total_cost)}</span>
          </div>
          {bill.water_fee > 0 && (
            <div className="col-span-2 flex flex-col items-center justify-center rounded-lg bg-[#16382c] px-1.5 sm:px-2 py-2 text-center border border-[#204a3c] sm:col-span-1">
              <span className="text-[11px] text-emerald-100/80 leading-tight">
                Nước{' '}
                {!isUndefined(bill.water_drinkers_count) && bill.water_drinkers_count < totalCount
                  ? `(${bill.water_drinkers_count}u)`
                  : 'lọc'}
              </span>
              <span className="text-xs font-bold text-[#38bdf8] mt-0.5">{formatVND(bill.water_fee)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom White Details Card */}
      <div className="p-4 sm:p-5 flex flex-col gap-4">
        {/* 2 Rate boxes */}
        {hasPlayers && (
          <div className="grid grid-cols-2 gap-2.5">
            {/* Box Nữ */}
            <div className="flex flex-col justify-between rounded-xl border border-pink-200/80 bg-[#fff5f8] p-3 shadow-xs">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] font-extrabold uppercase text-[#be185d]">MỨC ĐÓNG NỮ</span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-pink-100 px-2 py-0.5 text-center text-[11px] leading-tight font-bold text-[#be185d]">
                  {isCapInEffect ? `Tối đa ${bill.female_cap / 1000}k` : 'Chia đều'}
                </span>
              </div>
              <div className="my-1.5 text-2xl font-black text-gray-900 tracking-tight">
                {femaleCount ? formatVND(bill.rounded_female_unit) : '—'}
              </div>
              <div className="text-[11px] text-gray-500 font-medium">
                {femaleCount > 0
                  ? `${femaleCount} Nữ (${players.filter((p) => p.gender === 'FEMALE' && p.type === 'REGULAR').length} Cố định${players.filter((p) => p.gender === 'FEMALE' && p.type === 'GUEST').length > 0 ? `, ${players.filter((p) => p.gender === 'FEMALE' && p.type === 'GUEST').length} vãng lai` : ''})`
                  : '0 Nữ'}
              </div>
            </div>

            {/* Box Nam */}
            <div className="flex flex-col justify-between rounded-xl border border-blue-200/80 bg-[#f4f9ff] p-3 shadow-xs">
              <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] font-extrabold uppercase text-[#1d4ed8]">MỨC ĐÓNG NAM</span>
                <span className="shrink-0 whitespace-nowrap rounded-full bg-blue-100 px-2 py-0.5 text-center text-[11px] leading-tight font-bold text-[#1d4ed8]">
                  {isCapInEffect ? 'Chia phần còn lại' : 'Chia đều'}
                </span>
              </div>
              <div className="my-1.5 text-2xl font-black text-gray-900 tracking-tight">
                {maleCount ? formatVND(bill.rounded_male_unit) : '—'}
              </div>
              <div className="text-[11px] text-gray-500 font-medium truncate">
                {maleCount > 0
                  ? `${maleCount} Nam (${players.filter((p) => p.gender === 'MALE' && p.type === 'REGULAR').length} Cố định${players.filter((p) => p.gender === 'MALE' && p.type === 'GUEST').length > 0 ? `, ${players.filter((p) => p.gender === 'MALE' && p.type === 'GUEST').length} vãng lai` : ''})`
                  : '0 Nam'}
              </div>
            </div>
          </div>
        )}

        {/* Chi tiết từng người chơi */}
        <div>
          {hasPlayers ? (
            <>
              <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">CHI TIẾT</span>
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-bold normal-case tracking-normal text-gray-600">
                    {totalCount} người
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap uppercase text-[#059669]">Số tiền cần đóng</span>
              </div>
              {/* Mobile: không cuộn lồng trong thẻ (trang đã cuộn); desktop thẻ dính nên giới hạn chiều cao */}
              <div className="lg:max-h-120 lg:overflow-y-auto lg:pr-1">
                <ul aria-label="Thành viên cố định" className="divide-y divide-gray-100">
                  {regulars.map((p) => (
                    <PlayerRow key={p.player_id} player={p} bill={bill} />
                  ))}
                </ul>
                {guests.length > 0 && (
                  <section aria-labelledby="bill-guests-title" className="mt-2">
                    <h3
                      id="bill-guests-title"
                      className="flex items-center gap-1.5 border-t border-[#fed7aa] pt-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#c2410c]"
                    >
                      <UserPlus className="size-3.5" aria-hidden />
                      Vãng lai
                      <span className="rounded-md bg-[#ffedd5] px-1.5 py-0.5 text-[11px] normal-case tracking-normal">
                        {guests.length} người
                      </span>
                    </h3>
                    <ul aria-labelledby="bill-guests-title" className="flex flex-col gap-1">
                      {guests.map((p) => (
                        <PlayerRow key={p.player_id} player={p} bill={bill} />
                      ))}
                    </ul>
                  </section>
                )}
              </div>
              {prepayer && prepayerReceives > 0 && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <Wallet className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-semibold text-emerald-900">
                      {prepayer.name} nhận lại {formatVND(prepayerReceives)} từ {prepayerPayerCount} người
                    </span>
                    <span className="text-[11px] text-emerald-800">
                      Mọi người chuyển khoản cho {prepayer.name}. Phần của {prepayer.name} (
                      {formatVND(prepayer.rounded_payable + prepayer.water_credit)}) nằm trong số tiền đã trả trước.
                    </span>
                  </div>
                </div>
              )}
              <RoundingNote bill={bill} collected={collected} prepayer={prepayer} />
            </>
          ) : (
            <p className="text-center py-4 text-xs text-gray-500">Chọn thành viên hoặc thêm vãng lai để tính tiền.</p>
          )}
        </div>

        {/* Action Button */}
        <div className="flex flex-col gap-1.5 pt-1">
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            title={!cloudOnline ? 'Chưa kết nối Cloud' : saveBlockedReason}
            className={cn(
              'h-11 w-full gap-2 rounded-xl text-xs font-bold text-white shadow-sm',
              canSave ? 'bg-[#059669] hover:bg-[#047857] active:bg-[#065f46]' : 'bg-gray-300 text-gray-500 disabled:opacity-100',
            )}
          >
            {saving ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}
            Lưu vào Lịch sử
          </Button>
          {hasPlayers && saveBlockedReason && (
            <p className="text-center text-[11px] font-medium text-amber-600">{saveBlockedReason}</p>
          )}
        </div>
      </div>
    </div>
  );
}

const TAG_CLASS = 'flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-0.5 text-[11px] font-semibold';

/**
 * 1 dòng người chơi. Dòng 1: tên + vai trò + giới tính, bên phải là số tiền.
 * Dòng 2 (nếu có): các nhãn còn lại, trải hết chiều rộng. Vãng lai có nền cam nhạt và vạch cam bên trái.
 */
function PlayerRow({ player: p, bill }: { player: TSessionPlayerDraft; bill: TSessionDraft }) {
  const isPrepayer: boolean = p.player_id === bill.prepayer_id;
  const isGuest: boolean = p.type === 'GUEST';
  const noWater: boolean = !p.drinks_water && bill.water_fee > 0;
  const hasExtraTags: boolean = isGuest || noWater || isPrepayer || p.water_credit > 0;

  return (
    <li
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-sm',
        isGuest ? 'rounded-lg border-l-[3px] border-[#fb923c] bg-[#fff7ed] py-2 pr-2 pl-2.5' : 'py-2',
      )}
    >
      {/* Dòng 1: tên + vai trò + giới tính */}
      <div className="col-start-1 row-start-1 flex min-w-0 flex-wrap items-center gap-1">
        <span className="min-w-0 font-semibold wrap-break-word text-gray-900">{p.name}</span>
        <RoleBadge name={p.role} color={p.role_color} icon={p.role_icon} />
        <span
          className={cn(
            'shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold',
            p.gender === 'MALE' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700',
          )}
        >
          {p.gender === 'MALE' ? 'Nam' : 'Nữ'}
        </span>
      </div>

      {/* Số tiền: chỉ chiếm dòng 1 để dòng nhãn nằm sát ngay dưới tên */}
      {isPrepayer ? (
        <span className="col-start-2 row-start-1 whitespace-nowrap text-right text-xs font-bold text-emerald-700">
          Không cần đóng
        </span>
      ) : (
        <span
          className={cn(
            'col-start-2 row-start-1 text-right font-bold',
            p.rounded_payable < 0 ? 'text-amber-600' : 'text-gray-900',
          )}
        >
          {describePayable(p.rounded_payable)}
        </span>
      )}

      {/* Dòng 2: các nhãn còn lại */}
      {hasExtraTags && (
        <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-1">
          {isPrepayer && (
            <span className={cn(TAG_CLASS, 'border-emerald-200 bg-emerald-50 text-emerald-800')}>
              <Wallet className="size-3" aria-hidden />
              Đã trả trước
            </span>
          )}
          {p.water_credit > 0 && (
            <span className={cn(TAG_CLASS, 'border-sky-200 bg-sky-50 text-sky-800')}>
              <GlassWater className="size-3" aria-hidden />
              Ứng tiền nước
            </span>
          )}
          {isGuest && (
            <span
              className={cn(
                TAG_CLASS,
                p.guest_source === 'FACEBOOK'
                  ? 'border-blue-200 bg-blue-50 text-[#1877f2]'
                  : 'border-[#fed7aa] bg-white text-[#9a3412]',
              )}
            >
              {p.guest_source === 'FACEBOOK' ? 'Tuyển FB' : 'Bạn bè'}
            </span>
          )}
          {noWater && <span className={cn(TAG_CLASS, 'border-gray-200 bg-gray-100 text-gray-600')}>K.nước</span>}
        </div>
      )}
    </li>
  );
}

/**
 * Ghi chú chênh lệch do làm tròn: so tổng thu thực tế với số cần thu. Không lệch thì không hiện gì.
 * `collected` là tổng số tiền mọi người đóng sau khi làm tròn về hàng nghìn.
 */
function RoundingNote({ bill, collected, prepayer }: { bill: TSessionDraft; collected: number; prepayer?: TSessionPlayerDraft }) {
  const players = bill.session_players;
  // Trừ phần đã ứng trước (vd: người mua nước) vì khoản đó đã được trả, không cần thu lại
  const advanced: number = players.reduce((sum, p: TSessionPlayerDraft) => sum + p.water_credit, 0);
  // Người trả trước không đóng: trừ phần của họ khỏi số cần thu (cùng lượng đã bỏ khỏi `collected`)
  const expected: number = bill.total_cost - advanced - (prepayer?.rounded_payable ?? 0);
  const diff: number = collected - expected;
  if (diff === 0) return null;

  const advancer: TSessionPlayerDraft | undefined = players.find((p) => p.water_credit > 0);
  const deductions: string[] = advancer ? [`${formatVND(advanced)} ${advancer.name} ứng tiền nước`] : [];

  // Có người trả trước: khung xanh phía trên đã ghi số tiền thu lại, ở đây chỉ nói phần chênh do làm tròn
  if (prepayer) {
    return (
      <p className="mt-1.5 text-[11px] leading-relaxed text-gray-500">
        {prepayer.name} {diff > 0 ? 'nhận dư' : 'nhận thiếu'} {formatVND(Math.abs(diff))} so với số cần thu lại (
        {formatVND(expected)}) vì số tiền của mỗi người được làm tròn về hàng nghìn.
      </p>
    );
  }

  return (
    <div className="mt-1 flex flex-col gap-0.5 text-[11px] leading-relaxed text-gray-500">
      <p>
        Tổng thu từ mọi người: <span className="font-semibold text-gray-600">{formatVND(collected)}</span>
        {' · '}Cần thu: <span className="font-semibold text-gray-600">{formatVND(expected)}</span>
        {deductions.length > 0 ? ` (đã trừ ${deductions.join(' và ')})` : ''}
      </p>
      <p>
        {diff > 0 ? 'Dư' : 'Hụt'} {formatVND(Math.abs(diff))} vì số tiền của mỗi người được làm tròn về hàng nghìn.
      </p>
    </div>
  );
}
