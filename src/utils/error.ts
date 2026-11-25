import { PostgrestError } from '@supabase/supabase-js';

/**
 * Lời nhắn của 1 lỗi bất kỳ (giá trị `catch`, `error` của TanStack Query) để hiện cho người dùng.
 * Lỗi của Supabase (`PostgrestError`) cũng là `Error` nên lấy được `message`.
 */
export function errorMessage(err: unknown): string {
  if (err instanceof PostgrestError) {
    console.error(err.toJSON());
    return err.message;
  } else if (err instanceof Error) {
    console.log('Unknown error:', err.message);
    return err.message;
  } else {
    return String(err);
  }
}
