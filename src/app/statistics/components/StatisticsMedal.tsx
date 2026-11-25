import { cn } from 'cn';

/** Màu huy chương theo hạng: mặt, viền và ngôi sao. */
const MEDAL_COLORS: Record<1 | 2 | 3, { face: string; rim: string; text: string }> = {
  1: { face: '#fcd34d', rim: '#d97706', text: '#78350f' },
  2: { face: '#e2e8f0', rim: '#94a3b8', text: '#334155' },
  3: { face: '#fdba74', rim: '#c2410c', text: '#7c2d12' },
};

interface StatisticsMedalProps {
  place: 1 | 2 | 3;
  className?: string;
}

/** Huy chương vàng / bạc / đồng (dây xanh màu sân, ngôi sao ở giữa). Chỉ để trang trí. */
export default function StatisticsMedal({ place, className }: StatisticsMedalProps) {
  const { face, rim, text } = MEDAL_COLORS[place];

  return (
    <svg viewBox="0 0 32 38" className={cn('drop-shadow', className)} aria-hidden="true" focusable="false">
      {/* Dây đeo ngắn hình chữ V, màu xanh sân */}
      <path d="M8 0h6l4 10h-6z" fill="#0a6c44" />
      <path d="M24 0h-6l-4 10h6z" fill="#12925c" />
      {/* Mặt huy chương: viền đậm, mặt sáng, vòng chỉ mảnh và ngôi sao ở giữa */}
      <circle cx="16" cy="23" r="14" fill={rim} />
      <circle cx="16" cy="23" r="11.5" fill={face} />
      <circle cx="16" cy="23" r="9" fill="none" stroke={rim} strokeOpacity="0.45" strokeWidth="1" />
      <path d="M16 16.5l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill={text} fillOpacity="0.85" />
    </svg>
  );
}
