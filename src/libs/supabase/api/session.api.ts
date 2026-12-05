import type { TPaymentMethod, TSession, TSessionDraft } from '@/types/session.type';
import { addMonths, format, parse } from 'date-fns';
import { isEmpty } from 'lodash';
import { SupabaseClientApi } from '../client/supabase.client';

/** Buổi chơi: bảng `sessions` + từng người chơi trong bảng `session_players`. */
export class SessionApi extends SupabaseClientApi {
  /** Lấy các buổi chơi đã lưu kèm người chơi (theo thứ tự lúc tính tiền), mới nhất trước. */
  static async fetchAll(): Promise<TSession[]> {
    const { data, error } = await this.database
      .from('sessions')
      .select('*, session_players(*)')
      .order('created_at', { ascending: false })
      .order('position', {
        referencedTable: 'session_players',
        ascending: true,
      });
    if (error) throw error;
    // Các cột enum (gender, paid_method...) đã được database kiểm tra bằng `check`, chỉ thu hẹp kiểu.
    return data as TSession[];
  }

  /**
   * Các buổi chơi có ngày chơi trong tháng `month` ('yyyy-MM'), kèm người chơi như `fetchAll`.
   * Mới nhất trước (khớp index `sessions_iso_date`). `iso_date` là cột `date` nên so sánh chuỗi 'yyyy-MM-dd' không lệch múi giờ.
   */
  static async fetchByMonth(month: string): Promise<TSession[]> {
    const start: Date = parse(month, 'yyyy-MM', new Date());

    const { data, error } = await this.database
      .from('sessions')
      .select('*, session_players(*)')
      .gte('iso_date', format(start, 'yyyy-MM-dd'))
      .lt('iso_date', format(addMonths(start, 1), 'yyyy-MM-dd'))
      .order('iso_date', {
        ascending: false,
      })
      .order('created_at', {
        ascending: false,
      })
      .order('position', {
        referencedTable: 'session_players',
        ascending: true,
      });
    if (error) throw error;

    return data as TSession[];
  }

  /**
   * Các buổi chơi chưa thu đủ: còn ít nhất 1 người cần chuyển / được hoàn tiền (`rounded_payable <> 0`)
   * mà chưa được đánh dấu (`paid_method is null`). Mới nhất trước, kèm đủ người chơi như `fetchAll`.
   * `unpaid` là lần nhúng thứ 2 của `session_players`, rỗng `()` nên không trả về dữ liệu, chỉ dùng để lọc;
   * `!inner` bỏ các buổi không có dòng nào khớp.
   *
   * Khi `session_players` được nhúng 2 lần, PostgREST bỏ qua `session_players.order=position.asc`
   * và trả người chơi theo thứ tự bất kỳ, nên sắp lại theo `position` ở đây để giống `fetchAll`.
   */
  static async fetchUnsettled(): Promise<TSession[]> {
    const { data, error } = await this.database
      .from('sessions')
      .select('*, session_players(*), unpaid:session_players!inner()')
      .is('unpaid.paid_method', null)
      .neq('unpaid.rounded_payable', 0)
      .order('created_at', {
        ascending: false,
      });
    if (error) throw error;

    const sessions = data as TSession[];
    sessions.forEach((session: TSession) => {
      session.session_players.sort((a, b) => a.position - b.position);
    });
    return sessions;
  }

  /**
   * Lưu 1 buổi chơi mới cùng người chơi trong 1 transaction (hàm `save_session`). Trả về id buổi chơi.
   * Thứ tự người chơi trong mảng được lưu vào cột `position`.
   */
  static async save({ session_players, ...session }: TSessionDraft): Promise<string> {
    const players = session_players.map((player, position) => ({ ...player, position }));

    const { data, error } = await this.database.rpc('save_session', {
      p_session: session,
      p_players: players,
    });
    if (error) throw error;

    return data;
  }

  /** Xóa 1 buổi chơi; người chơi của buổi đó tự bị xóa theo (`on delete cascade`). */
  static async delete(id: string): Promise<void> {
    const { data, error } = await this.database.from('sessions').delete().eq('id', id).select('id');
    if (error) throw error;
    if (isEmpty(data)) throw new Error('Không xóa được buổi chơi: buổi chơi không tồn tại hoặc bạn không có quyền.');
  }

  /**
   * Đánh dấu / bỏ đánh dấu đã chuyển tiền cho 1 hoặc nhiều người của 1 buổi, trong 1 lệnh update.
   * `method = null` = bỏ đánh dấu. `paidAt` truyền từ app để giao diện (cập nhật optimistic) và database cùng giá trị.
   */
  static async updatePayments(
    sessionId: string,
    playerIds: string[],
    method: TPaymentMethod | null,
    paidAt: string | null,
  ): Promise<void> {
    if (isEmpty(playerIds)) return;

    const { data, error } = await this.database
      .from('session_players')
      .update({
        paid_method: method,
        paid_at: method ? paidAt : null,
      })
      .eq('session_id', sessionId)
      .in('player_id', playerIds)
      .select('player_id');

    if (error) throw error;
    if (isEmpty(data))
      throw new Error('Không cập nhật được trạng thái thanh toán: buổi chơi không tồn tại hoặc bạn không có quyền.');
  }

  /**
   * Sửa người đã thanh toán trước (tiền sân và tiền cầu) của 1 buổi đã lưu (hàm `update_session_prepayer`).
   * Không đổi cột khác hay dòng `session_players`. RLS `session:write` áp cho lệnh update bên trong;
   * hàm báo lỗi khi không dòng nào được sửa hoặc Prepayer không thuộc buổi. `null` = "Chưa ghi nhận".
   */
  static async updatePrepayer(sessionId: string, prepayerId: string | null): Promise<void> {
    const { error } = await this.database.rpc('update_session_prepayer', {
      p_session_id: sessionId,
      // Kiểu sinh ra của tham số là `string` (không nhận null); SQL dùng `nullif(p_prepayer_id, '')`
      // nên gửi '' để xóa Prepayer (lưu thành null).
      p_prepayer_id: prepayerId ?? '',
    });
    if (error) throw error;
  }
}
