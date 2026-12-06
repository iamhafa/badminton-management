'use client';

import ReloadButton from '@/components/common/ReloadButton';
import { Switch } from '@/components/ui/switch';
import { TSession } from '@/types/session.type';
import { cn } from 'cn';
import { useId } from 'react';
import { HistoryAllSettled, HistoryEmpty, HistorySkeleton } from './components/HistoryEmptyStates';
import HistoryMonthHeader from './components/HistoryMonthHeader';
import HistorySessionCard from './components/HistorySessionCard';
import { useHistoryPage } from './hook/use-history-page';
import { ALL_GROUPS, TGroupFilterOption } from './utils/filter.util';

export default function HistoryPage() {
  const unsettledSwitchId = useId();
  const {
    cloudOnline,
    loading,
    error,
    totalCount,
    visibleCount,
    unsettledCount,
    months,
    filterOptions,
    groupFilter,
    setGroupFilter,
    unsettledOnly,
    toggleUnsettledOnly,
    expandedId,
    setExpandedId,
    deletingId,
    groupNameOf,
    refresh,
    setPayment,
    markAllPaid,
    updateSessionPrepayer,
    removeSession,
  } = useHistoryPage();

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Lịch sử buổi chơi ({visibleCount})</h2>
        <ReloadButton onClick={refresh} loading={loading} disabled={!cloudOnline} />
      </div>

      {totalCount > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {filterOptions.length > 1 && (
            <fieldset className="flex min-w-0 flex-wrap gap-1.5">
              <legend className="sr-only">Lọc theo nhóm</legend>
              {[
                {
                  id: ALL_GROUPS,
                  name: 'Tất cả',
                  count: totalCount,
                },
                ...filterOptions,
              ].map((opt: TGroupFilterOption) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupFilter(opt.id)}
                  aria-pressed={groupFilter === opt.id}
                  className={cn(
                    'min-h-10 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a6c44] sm:min-h-0 sm:py-1',
                    groupFilter === opt.id
                      ? 'border-[#0a6c44] bg-[#0a6c44] text-white'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50',
                  )}
                >
                  {opt.name} ({opt.count})
                </button>
              ))}
            </fieldset>
          )}
          <label
            htmlFor={unsettledSwitchId}
            className={cn(
              'inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors select-none sm:min-h-0 sm:py-1',
              filterOptions.length > 1 && 'sm:ml-auto',
              unsettledOnly
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50',
            )}
          >
            <Switch
              id={unsettledSwitchId}
              checked={unsettledOnly}
              onCheckedChange={toggleUnsettledOnly}
              className="cursor-pointer data-checked:bg-amber-600"
            />
            <span>Chưa thu đủ</span>
            {unsettledCount > 0 && (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[11px] leading-none font-semibold tabular-nums',
                  unsettledOnly ? 'bg-amber-600 text-white' : 'bg-amber-100 text-amber-800',
                )}
              >
                {unsettledCount}
              </span>
            )}
          </label>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {loading && totalCount === 0 ? (
        <HistorySkeleton />
      ) : totalCount === 0 ? (
        <HistoryEmpty />
      ) : visibleCount === 0 ? (
        <HistoryAllSettled />
      ) : (
        <div className="flex flex-col gap-3">
          {months.map((month) => (
            <section key={month.key} className="flex flex-col gap-2" aria-label={month.label}>
              <HistoryMonthHeader
                label={month.label}
                count={month.sessions.length}
                total={month.total}
                outstanding={month.outstanding}
              />
              <ul className="flex flex-col gap-2.5">
                {month.sessions.map((bill: TSession) => (
                  <li key={bill.id}>
                    <HistorySessionCard
                      bill={bill}
                      groupName={groupNameOf(bill)}
                      expanded={expandedId === bill.id}
                      onExpandedChange={(open) => setExpandedId(open ? (bill.id ?? null) : null)}
                      deleting={deletingId === bill.id}
                      cloudOnline={cloudOnline}
                      onDelete={() => removeSession(bill)}
                      onSetPayment={(playerId, paid) => setPayment(bill, playerId, paid)}
                      onMarkAllPaid={() => markAllPaid(bill)}
                      onSetPrepayer={(id) => updateSessionPrepayer(bill, id)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
