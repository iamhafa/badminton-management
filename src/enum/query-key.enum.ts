/**
 * Các phần của query key / mutation key TanStack Query. Key là mảng ghép từ các phần này,
 * VD: `[EQueryKey.SESSIONS, EQueryKey.SESSIONS_UNSETTLED]`. Invalidate theo tiền tố (`[EQueryKey.SESSIONS]`)
 * thì làm mới mọi query bắt đầu bằng phần đó.
 */
export enum EQueryKey {
  COURTS = 'courts',
  GROUPS = 'groups',
  ROLES = 'roles',
  SESSIONS = 'sessions',
  SHUTTLECOCKS = 'shuttlecocks',
  /** `[SESSIONS, SESSIONS_UNSETTLED]`: các buổi chơi chưa thu đủ. */
  SESSIONS_UNSETTLED = 'sessions-unsettled',
  /** `[SESSIONS, SESSIONS_UPDATE_PAYMENTS]`: mutation key của lần đánh dấu chuyển tiền. */
  SESSIONS_UPDATE_PAYMENTS = 'sessions-update-payments',
  /** `[SESSIONS, SESSIONS_UPDATE_PREPAYER]`: mutation key của lần đổi người trả trước tiền sân. */
  SESSIONS_UPDATE_PREPAYER = 'sessions-update-prepayer',
  /** `[SESSIONS, SESSIONS_MONTH, 'yyyy-MM']`: các buổi chơi của 1 tháng (màn hình Thống kê). */
  SESSIONS_MONTH = 'sessions-month',
}
