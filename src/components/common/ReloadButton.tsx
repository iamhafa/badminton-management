'use client';

import { Button } from '@/components/ui/button';
import { cn } from 'cn';
import { RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type ComponentProps } from 'react';

export interface ReloadButtonProps extends ComponentProps<typeof Button> {
  /** Trạng thái đang tải từ server / query. */
  loading?: boolean;
  /** Nhãn nút, mặc định là 'Tải lại'. */
  label?: string;
}

/**
 * Nút "Tải lại" dùng chung cho các màn hình (Lịch sử, Thống kê...).
 * Tích hợp animation xoay icon (tối thiểu 1s để hoàn thành 1 vòng quay)
 * và hiệu ứng nhấn nút (scale-down) xúc giác khi click.
 */
export default function ReloadButton({
  loading = false,
  label = 'Tải lại',
  disabled = false,
  onClick,
  className,
  variant = 'ghost',
  size = 'sm',
  children,
}: ReloadButtonProps) {
  const [spinning, setSpinning] = useState<boolean>(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const isSpinning: boolean = loading || spinning;

  const handleClick: ComponentProps<typeof Button>['onClick'] = (e) => {
    if (disabled || loading) return;

    // Giữ hiệu ứng xoay tối thiểu 1s khớp với chu kỳ 1s của animate-spin
    setSpinning(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setSpinning(false);
    }, 1000);

    onClick?.(e);
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled || loading}
      onClick={handleClick}
      className={cn(
        'min-h-10 cursor-pointer select-none transition-transform duration-100 ease-out active:scale-92 active:opacity-80 sm:min-h-0',
        className,
      )}
    >
      <RotateCcw className={cn(isSpinning && 'animate-spin shimmer-reverse')} />
      {children ?? label}
    </Button>
  );
}
