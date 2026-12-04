import { cn } from 'cn';
import { Droplet, DropletOff, GlassWater, Wallet, type LucideIcon } from 'lucide-react';

/** Trạng thái của người chơi trong một buổi, hiện dưới tên ở màn Tính tiền và Lịch sử. */
export type PlayerTagKind = 'prepaid' | 'water-credit' | 'drinks-water' | 'no-water';

interface PlayerTagMeta {
  label: string;
  icon: LucideIcon;
  /** Màu viền, nền, chữ của loại nhãn này. */
  colorClass: string;
}

/** Nguồn duy nhất cho chữ, icon và màu của từng loại nhãn. */
const PLAYER_TAG_META: Record<PlayerTagKind, PlayerTagMeta> = {
  prepaid: {
    label: 'Đã trả trước',
    icon: Wallet,
    colorClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  'water-credit': {
    label: 'Ứng tiền nước',
    icon: GlassWater,
    colorClass: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  'drinks-water': {
    label: 'Có nước',
    icon: Droplet,
    colorClass: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  },
  'no-water': {
    label: 'Không nước',
    icon: DropletOff,
    colorClass: 'border-gray-200 bg-gray-100 text-gray-600',
  },
};

interface PlayerTagProps {
  kind: PlayerTagKind;
  /** Chú thích khi rê chuột, vd số tiền đã ứng: `Ứng tiền nước 40.000đ`. Mặc định là chữ của nhãn. */
  title?: string;
  className?: string;
}

/**
 * Nhãn trạng thái góc vuông, có viền, nằm dưới tên người chơi.
 * Khác `RoleBadge` / `GuestBadge` (bo tròn, cạnh tên): những badge đó cho biết người chơi là ai, nhãn này cho biết trạng thái trong buổi.
 */
export default function PlayerTag({ kind, title, className }: PlayerTagProps) {
  const { label, icon: Icon, colorClass } = PLAYER_TAG_META[kind];

  return (
    <span
      title={title ?? label}
      className={cn(
        'flex shrink-0 items-center gap-0.5 rounded border px-1.5 py-0.5 text-[11px] font-semibold',
        colorClass,
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}
