import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from 'cn';
import { isEmpty } from 'lodash';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';

export interface SettingsListItemAction {
  key: string;
  label: string;
  icon: LucideIcon;
  onSelect: VoidFunction;
  /** Kiểu nguy hiểm (chữ đỏ), dùng cho thao tác xóa. */
  destructive?: boolean;
  /** Thêm đường kẻ phân cách phía trên mục này. */
  separatorBefore?: boolean;
}

interface SettingsListItemProps<T extends string> {
  /** Nội dung chính của dòng (tên, mô tả...). Chữ tự xuống dòng ở bất kỳ đâu. */
  children: ReactNode;
  /** Phần phụ dưới nội dung (VD: các chip liên kết). Nằm ngoài vùng `href` nên được chứa link. */
  footer?: ReactNode;
  /** Các mục trong menu "⋯" ở góc phải. */
  actions: SettingsListItemAction[];
  /** aria-label của nút "⋯" (VD: "Tùy chọn sân Mỹ Đình"). */
  actionsLabel: string;
  /** Khóa nút "⋯" (VD: khi mất kết nối Cloud). */
  disabled?: boolean;
  /**
   * Có `href` thì vùng nội dung trở thành `next/link` (bấm cả thẻ để mở), nằm cạnh nút "⋯"
   * chứ không bọc nút. Khi đó `children` không được chứa link hay nút khác; đặt chúng vào `footer`.
   */
  href?: Route<T>;
  /** Lớp màu (VD: `bg-amber-500`) cho vạch nhấn mảnh ở mép trái dòng. Bỏ trống để không có vạch. */
  accentClassName?: string;
}

const CONTENT_CLASS = 'flex min-w-0 flex-1 flex-col gap-0.5 px-3 py-2';

/**
 * Khung một dòng trong danh sách của các trang Cài đặt: khối nội dung (không tương tác, hoặc là link
 * khi có `href`), menu "⋯" ở góc trên bên phải và phần `footer` tùy chọn. Dùng bên trong `SettingsListCard`.
 */
export default function SettingsListItem<T extends string>({
  children,
  footer,
  actions,
  actionsLabel,
  disabled,
  href,
  accentClassName,
}: SettingsListItemProps<T>) {
  return (
    <li className={cn('flex min-w-0 flex-col gap-1 p-1', accentClassName && 'relative')}>
      {accentClassName && (
        <span aria-hidden className={cn('pointer-events-none absolute inset-y-2 left-0 w-1 rounded-r-full', accentClassName)} />
      )}
      <div className="flex min-w-0 items-start gap-1">
        {href ? (
          <Link
            href={href}
            className={cn(
              CONTENT_CLASS,
              'rounded-xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
            )}
          >
            {children}
          </Link>
        ) : (
          <div className={CONTENT_CLASS}>{children}</div>
        )}
        {!isEmpty(actions) && (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={disabled}
              render={
                <Button variant="ghost" size="icon" className="size-11 shrink-0 self-start text-muted-foreground sm:size-9" />
              }
              aria-label={actionsLabel}
            >
              <Ellipsis className="size-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-max">
              {actions.map(({ key, label, icon: Icon, onSelect, destructive, separatorBefore }: SettingsListItemAction) => (
                <Fragment key={key}>
                  {separatorBefore && <DropdownMenuSeparator />}
                  <DropdownMenuItem variant={destructive ? 'destructive' : 'default'} onClick={onSelect}>
                    <Icon aria-hidden /> {label}
                  </DropdownMenuItem>
                </Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {footer}
    </li>
  );
}
