/** Màu của 1 nhóm trên màn hình Thống kê. Tránh xanh lá vì đó là màu sân (màu chính của app). */
export type TGroupColor = {
  /** Chấm màu (lịch, nút lọc, tiêu đề sổ điểm danh). */
  dot: string;
  /** Vạch màu bên trái chi tiết buổi chơi. */
  bar: string;
};

const GROUP_COLORS: TGroupColor[] = [
  { dot: 'bg-blue-600', bar: 'border-blue-600' },
  { dot: 'bg-violet-600', bar: 'border-violet-600' },
  { dot: 'bg-pink-500', bar: 'border-pink-500' },
  { dot: 'bg-amber-500', bar: 'border-amber-500' },
  { dot: 'bg-cyan-600', bar: 'border-cyan-600' },
];

/** Màu theo thứ tự của nhóm trong danh sách nhóm; quá 5 nhóm thì lặp lại từ đầu. */
export function groupColor(index: number): TGroupColor {
  return GROUP_COLORS[index % GROUP_COLORS.length];
}
