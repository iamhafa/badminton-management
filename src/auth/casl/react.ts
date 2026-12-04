'use client';

// Tách khỏi `ability.ts` vì `@casl/react` tạo React context khi nạp module, nên chỉ được nạp phía client.
import { Can as CaslCan, useAbility } from '@casl/react';
import type { AppAbility } from './ability';

/**
 * `<Can>` đã gắn kiểu `AppAbility`: dùng để ẩn/hiện JSX, gợi ý và kiểm tra `I`, `a`, `this`, `field`.
 * */
export const Can = CaslCan<AppAbility>;

/**
 * Ability hiện tại cho kiểm tra quyền trong logic (hook, điều kiện, danh sách). Cập nhật khi quy tắc đổi.
 * */
export function useAppAbility(): AppAbility {
  return useAbility<AppAbility>();
}
