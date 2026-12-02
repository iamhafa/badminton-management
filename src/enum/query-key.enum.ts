/**
 * Các phần của query key / mutation key TanStack Query. Key là mảng ghép từ các phần này,
 * VD: `[EQueryKey.SESSIONS, EQueryKey.SESSIONS_UNSETTLED]`. Invalidate theo tiền tố (`[EQueryKey.SESSIONS]`)
 * thì làm mới mọi query bắt đầu bằng phần đó.
 */
export enum EQueryKey {
  COURTS = 'courts',
  GROUPS = 'groups',
  ROLES = 'roles',
  /** Danh sách tài khoản đăng nhập (bảng `profiles`) ở màn Tài khoản. */
  PROFILES = 'profiles',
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
  /** Danh sách Chức danh thành viên (bảng `member_titles`, kèm quyền của từng chức danh). */
  MEMBER_TITLES = 'member-titles',
  /** `[MEMBER_TITLES, MEMBER_TITLES_SAVE]`: mutation key của lần lưu (thêm/sửa) Chức danh. */
  MEMBER_TITLES_SAVE = 'member-titles-save',
  /** `[MEMBER_TITLES, MEMBER_TITLES_DELETE]`: mutation key của lần xóa Chức danh. */
  MEMBER_TITLES_DELETE = 'member-titles-delete',
  /** `[PERMISSIONS_SAVE]`: mutation key của lần lưu quyền cho Chức danh / Vai trò. */
  PERMISSIONS_SAVE = 'permissions-save',
  /** Các nhóm mà tài khoản đăng nhập đã liên kết với thành viên (`members.profile_id`). */
  MEMBERSHIPS = 'memberships',
  /** `[MEMBERSHIPS, MEMBERSHIPS_LINK_MEMBER]`: mutation key của lần liên kết / gỡ liên kết thành viên với tài khoản. */
  MEMBERSHIPS_LINK_MEMBER = 'memberships-link-member',
}
