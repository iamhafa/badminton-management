import {
  addDays,
  format,
  getDaysInMonth,
  getISODay,
  isAfter,
  isSunday,
  isValid,
  parse,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { vi } from 'date-fns/locale';

// Các hàm thuần dựng lưới lịch tháng cho màn hình Thống kê.

/**
 * Tiêu đề các cột của lịch, tuần bắt đầu từ Thứ Hai (khớp `buildMonthGrid`).
 * Nhãn lấy từ locale `vi` của date-fns, định dạng `EEEEE`: 'T2' ... 'T7', 'CN' (cùng định dạng với ô ngày ở trang Lịch sử).
 */
export const WEEKDAY_HEADERS: { label: string; isSunday: boolean }[] = Array.from({ length: 7 }, (_, i) => {
  const day = addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), i);

  return {
    label: format(day, 'EEEEE', { locale: vi }),
    isSunday: isSunday(day),
  };
});

/** 1 ô lịch: 1 ngày trong tháng, hoặc `null` cho ô trống trước ngày 1 / sau ngày cuối tháng. */
export type TCalendarCell = { isoDate: string; day: number } | null;

/** Các ô lịch của tháng chứa `month`, tuần bắt đầu Thứ Hai, số ô luôn chia hết cho 7. */
export function buildMonthGrid(month: Date): TCalendarCell[] {
  const first = startOfMonth(month);
  const cells: TCalendarCell[] = Array.from({ length: getISODay(first) - 1 }, () => null);
  for (let i = 0; i < getDaysInMonth(first); i++) {
    cells.push({
      isoDate: format(addDays(first, i), 'yyyy-MM-dd'),
      day: i + 1,
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const MONTH_PARAM_REGEX: RegExp = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Định dạng ngày thành khóa tháng `yyyy-MM`. */
export function monthKey(date: Date): string {
  return format(date, 'yyyy-MM');
}

/** Đọc tháng hợp lệ từ query `?month=yyyy-MM`; không hợp lệ hoặc ở tương lai thì về tháng hiện tại. */
export function resolveMonthParam(raw: string | null): string {
  const currentStart = startOfMonth(new Date());
  const current = monthKey(currentStart);
  if (!raw || !MONTH_PARAM_REGEX.test(raw)) return current;
  const parsed = parse(raw, 'yyyy-MM', new Date());
  if (!isValid(parsed) || isAfter(parsed, currentStart)) return current;
  return raw;
}
