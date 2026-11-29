# Statistics Real Data Implementation Plan

> **For agentic workers:** Thực hiện lần lượt từng task, đánh dấu checkbox (`- [ ]`) khi xong. Không đổi giao diện đã chốt (mockup tháng 11/2026), chỉ thay dữ liệu mẫu bằng dữ liệu thật.

**Goal:** Màn hình Thống kê (`/statistics`) dùng dữ liệu thật từ Supabase: số liệu tháng, lịch chơi, danh sách buổi và bảng xếp hạng thành viên năng nổ của từng nhóm. Xóa `app/statistics/utils/mock.ts`.

**Architecture:**

- 1 query mới theo tháng: `SessionApi.fetchByMonth(month)` lấy các buổi có `iso_date` trong tháng, cùng hình dạng `TSession` (`*, session_players(*)`) như `fetchAll`. Query key `['sessions', 'sessions-month', 'yyyy-MM']` nằm dưới tiền tố `['sessions']`, nên mọi mutation hiện có (lưu buổi, xóa buổi, đánh dấu đã thu, xóa sân / loại cầu) tự cập nhật hoặc làm mới query này mà không phải sửa.
- Danh sách thành viên hiện tại lấy từ `useQueryGroups()` (đã có, `groups` kèm `members`).
- Mọi phép tính (tóm tắt, lịch, danh sách buổi, bảng xếp hạng) là hàm thuần trong `app/statistics/utils/stats.ts`. `useStatisticPage` chỉ ghép query + state + các hàm đó.
- Không cần migration: đã có index `sessions_iso_date (iso_date desc, created_at desc)` cho truy vấn theo khoảng ngày.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, TanStack Query v5, Supabase (PostgREST), date-fns.

## Bối cảnh (hiện trạng)

- Giao diện `/statistics` đã chốt, chạy bằng dữ liệu mẫu trong `utils/mock.ts` (`MOCK_GROUPS`, `mockSessions`, `mockMembers`) và các type `TStatisticsSession`, `TStatisticsMember`.
- `useStatisticPage` đang tự tính mọi thứ ngay trong hook.
- `sessions.iso_date` là cột `date` (Supabase trả `'yyyy-MM-dd'`), `group_id` có thể `null` khi nhóm đã bị xóa (vẫn còn `group_name`).
- `session_players.player_id` = `members.id` với thành viên cố định (`type = 'REGULAR'`), `guest_...` với khách vãng lai (`type = 'GUEST'`). Id thành viên ổn định: `save_group` upsert theo id, thành viên mới được `crypto.randomUUID()`.
- `session_players` lưu bản sao `name`, `gender`, `role` tại thời điểm chơi.
- Trang Lịch sử đã có `sessionGroupKey` / `sessionGroupName` (trong `app/history/utils/filter.ts`) để tách buổi của nhóm đã xóa theo `group_name`.

## Quyết định đã chốt (25/11/2026)

1. **Nguồn dữ liệu:** query riêng theo tháng (`fetchByMonth`).
2. **Thành viên vào nhóm sau tháng đang xem:** vẫn hiện trong bảng xếp hạng với 0 buổi.
3. **Người đã rời nhóm nhưng có chơi trong tháng:** vẫn hiện, tên / giới tính lấy từ `session_players` của buổi gần nhất.
4. **Nhóm đã bị xóa:** vẫn có nút lọc và bảng xếp hạng, chỉ gồm người có mặt ít nhất 1 buổi.
5. **Tháng mặc định:** tháng hiện tại (đổi ngày 25/11/2026, trước đó là tháng trước); nút "tháng sau" dừng ở tháng hiện tại.
6. **Xếp hạng liền mạch theo số buổi (dense rank):** bằng số buổi thì cùng hạng; hạng kế tiếp là mức số buổi kế tiếp. VD: 6, 5, 5, 4 → hạng 1, 2, 2, 3. Mỗi hạng hiển thị thành 1 mức chuyên cần (đổi từ bục vinh danh ngày 25/11/2026 vì quá nhiều người cùng hạng); 3 mức đầu (≥ 1 buổi) đeo huy chương.
7. **Giới tính:** hiện nhãn Nam / Nữ cạnh tên mọi người trong bảng xếp hạng, kể cả ở 3 mức có huy chương.

## Global Constraints

- Tuân thủ `AGENTS.md`: `page.tsx` chỉ là UI; state / handler trong `useStatisticPage`; hàm thuần trong `app/statistics/utils/`; query hook dùng chung trong `src/hooks/`; query key lấy từ enum `QueryKey`; không import chéo giữa các route; không sửa `src/components/ui/`.
- Không thêm mapper đổi tên field: dùng thẳng `TSession`, `TSessionPlayer`, `TGroup`, `TMember`. Type mới của màn hình chỉ là dữ liệu đã tính để hiển thị.
- Không đổi giao diện (class, bố cục, câu chữ) trừ chỗ bắt buộc vì dữ liệu thật (VD: "Chưa rõ sân" khi `court_name` rỗng, trạng thái đang tải / lỗi).
- Kiểm tra trước khi xong: `npx next typegen && npx tsc --noEmit -p .`, `pnpm lint`, `pnpm format`.

## Review Focus

- Số liệu khớp tuyệt đối với database (đối chiếu bằng SQL ở Task 8), kể cả khi lọc theo nhóm.
- Xóa 1 buổi ở `/history` hoặc lưu buổi mới ở `/calculator` rồi quay lại `/statistics` phải thấy số liệu mới.
- Chuyển tháng không nháy trạng thái "Tháng này chưa có buổi chơi nào" trong lúc đang tải.
- Khách vãng lai: tính vào "Lượt tham gia" và số người của buổi, không có trong bảng xếp hạng.
- Nhóm đã xóa và thành viên đã rời nhóm hiển thị đúng theo quyết định #3, #4.

---

### Task 1: Tầng dữ liệu (API + query key)

**Files:**

- Modify: `src/libs/enum/query-key.enum.ts`
- Modify: `src/libs/supabase/api/session.api.ts`

**Steps:**

- [x] 1. Thêm `SESSIONS_MONTH = 'sessions-month'` vào enum `QueryKey`, comment: `[SESSIONS, SESSIONS_MONTH, 'yyyy-MM']`: các buổi của 1 tháng (màn hình Thống kê).
- [x] 2. Thêm `SessionApi.fetchByMonth(month: string): Promise<TSession[]>` (`month` = `'yyyy-MM'`):
  - Tính `from = 'yyyy-MM-01'` và `to` = ngày 1 của tháng sau (dùng `date-fns`: `parse` + `addMonths` + `format`). So sánh chuỗi `'yyyy-MM-dd'` với cột `date` nên không lệch múi giờ.
  - `.select('*, session_players(*)').gte('iso_date', from).lt('iso_date', to)`
  - `.order('iso_date', { ascending: false }).order('created_at', { ascending: false })` (khớp index `sessions_iso_date`).
  - `.order('position', { referencedTable: 'session_players', ascending: true })`. Chỉ nhúng `session_players` 1 lần nên lệnh sắp xếp này có tác dụng (khác `fetchUnsettled`).
  - `if (error) throw error; return data as TSession[];`
- [x] 3. Chạy thử query trên local stack bằng `curl` (nhớ `--noproxy '127.0.0.1'`) với 2 tháng: tháng có buổi và tháng trống.

### Task 2: Query hook theo tháng

**Files:**

- Modify: `src/hooks/useQuerySessions.ts`

**Steps:**

- [x] 1. Thêm `useQueryMonthSessions(month: string)`:
  ```ts
  useQuery<TSession[], Error>({
    queryKey: [QueryKey.SESSIONS, QueryKey.SESSIONS_MONTH, month],
    queryFn: () => SessionApi.fetchByMonth(month),
    placeholderData: keepPreviousData,
  });
  ```
  **Không dùng `initialData: []`** (khác các hook khác): `initialData` được gán cho từng key mới, nên mỗi lần chuyển tháng sẽ hiện `[]` (trạng thái "chưa có buổi") trước khi tải xong, và `placeholderData` không có tác dụng. Ghi lý do này trong JSDoc. Nơi dùng xử lý `data ?? []` và `isPending`.
- [x] 2. Kiểm tra (đọc code, không sửa) các mutation hiện có vẫn đúng với query mới:
  - `useMutateSaveSession`: invalidate `[SESSIONS]` → tháng đang xem tải lại.
  - `useMutateDeleteSession`: `setQueriesData([SESSIONS])` lọc theo id → buổi bị xóa biến mất ngay khỏi tháng; rollback qua `snapshotSessions` (cũng chụp query tháng).
  - `useMutateUpdatePayments`: sửa `paid_method` trong cache tháng, vô hại (Thống kê không dùng trạng thái thu tiền).
  - Xóa nhóm / sân / loại cầu: invalidate `[SESSIONS]`.

### Task 3: Chuyển hàm nhóm của buổi chơi sang `src/utils/`

Lý do: route thứ 2 (`/statistics`) cần `sessionGroupKey` / `sessionGroupName`; theo AGENTS.md mục 1, route không import lẫn nhau, nên chuyển sang thư mục dùng chung.

**Files:**

- Modify: `src/utils/session.ts`
- Modify: `src/app/history/utils/filter.ts`

**Steps:**

- [x] 1. Chuyển `sessionGroupKey`, `sessionGroupName`, hằng `UNKNOWN_GROUP` và `DELETED_GROUP_PREFIX` sang `src/utils/session.ts`. Hàm thuần, chỉ phụ thuộc type, đúng quy ước `src/utils/`.
- [x] 2. `app/history/utils/filter.ts` import lại từ `@/utils/session`. Giữ nguyên `ALL_GROUPS`, `buildGroupFilterOptions`, `filterSessionsByGroup`.
- [x] 3. Mở `/history` kiểm tra bộ lọc nhóm vẫn đúng.

### Task 4: Hàm thuần tính số liệu thống kê

**Files:**

- Create: `src/app/statistics/utils/stats.ts`
- Modify: `src/app/statistics/utils/color.ts` (nếu cần)

**Types** (thay `TStatisticsSession` / `TStatisticsMember` trong `mock.ts`):

- `TStatisticsGroup = { key: string; name: string; color: TGroupColor; members: TMember[] | null }`. `key` = `sessionGroupKey`; `members = null` với nhóm đã xóa.
- Giữ nguyên các type hiển thị đang có trong hook: `TStatisticsGroupOption`, `TStatisticsCalendarDay`, `TStatisticsSessionRow`, `TRankedMember`, `TRankedEntry`, `TLeaderboard`. Chuyển sang `stats.ts`; `TStatisticsSessionRow` dựng từ `TSession` + `groupName`, `color`, `dateLabel`, `playerCount`, `femaleCount`.

**Steps:**

- [x] 1. `buildStatisticsGroups(sessions, groups)`: các nhóm có buổi trong tháng, theo thứ tự `groups`; nhóm đã xóa (key `deleted:<tên>`) đứng cuối, tên lấy từ `group_name`. Màu gán theo vị trí trong danh sách này (`groupColor(i)`).
- [x] 2. `summarizeSessions(sessions)` → `{ sessionCount, participantCount, totalCost, shuttlesUsed }`. `participantCount` = tổng `session_players.length` (có cả khách).
- [x] 3. `buildCalendar(monthDate, sessions, colorOf)`: dùng `buildMonthGrid`; mỗi ô là màu các nhóm chơi ngày đó (không trùng).
- [x] 4. `buildSessionRows(sessions, groupOf)`: mới nhất trước; `playerCount` / `femaleCount` dùng `countPlayers` (`@/utils/session`); `court_name` rỗng → `'Chưa rõ sân'`; `dateLabel` = `format(parseIsoDate(iso_date), 'EEEE, dd/MM', { locale: vi })`.
- [x] 5. `buildLeaderboard(group, groupSessions)`:
  - Đếm số buổi có mặt theo `player_id`, chỉ `type === 'REGULAR'`.
  - Danh sách người = mọi thành viên hiện tại của nhóm (quyết định #2) **hợp với** người có mặt nhưng không còn trong nhóm (quyết định #3, tên / giới tính lấy từ `session_players` của buổi gần nhất).
  - Nhóm đã xóa (`members = null`): chỉ những người có mặt (quyết định #4).
  - Sắp theo số buổi giảm dần, bằng nhau theo tên (`localeCompare(..., 'vi')`); hạng liền mạch theo số buổi (quyết định #6). `tiers` = mọi mức số buổi, mỗi mức `{ rank, count, members }` (kể cả mức 0 buổi).
- [x] 6. Mọi hàm không dùng React, không gọi Supabase.

### Task 5: Nối dữ liệu vào `useStatisticPage`

**Files:**

- Modify: `src/app/statistics/hooks/useStatisticPage.ts`
- Modify: `src/app/statistics/components/StatisticsSessionItem.tsx` (đổi tên field theo `TStatisticsSessionRow` mới: `player_count` → `playerCount`...)
- Delete: `src/app/statistics/utils/mock.ts`

**Steps:**

- [x] 1. Gọi `useQueryMonthSessions(month)` và `useQueryGroups()`.
- [x] 2. Lọc nhóm theo `groupFilter` (giá trị = `key` của `TStatisticsGroup`, `ALL_GROUPS` = tất cả), rồi gọi các hàm ở Task 4. Bọc bằng `useMemo` theo `[sessions, groups, groupFilter, month]` như `useHistoryPage`.
- [x] 3. Giữ nguyên các giá trị trả về mà `page.tsx` đang dùng (`monthTitle`, `figures`, `calendar`, `sessionRows`, `leaderboards`...) để `page.tsx` gần như không đổi.
- [x] 4. Trả thêm: `loading` (`isPending` của query tháng, hoặc `groups` đang tải lần đầu), `refreshing` (`isPlaceholderData` khi đang chuyển tháng), `error` (chuỗi `Không tải được thống kê: ${errorMessage(err)}`), `refresh()`.
- [x] 5. Nếu nhóm đang lọc không có buổi trong tháng mới (VD: chuyển tháng), tự về `ALL_GROUPS`.
- [x] 6. Xóa `mock.ts` và mọi import tới nó.

### Task 6: Trạng thái tải / lỗi trên `page.tsx`

**Files:**

- Modify: `src/app/statistics/page.tsx`
- Create: `src/app/statistics/components/StatisticsSkeleton.tsx`

**Steps:**

- [x] 1. Lần tải đầu (`loading`): hiện `StatisticsSkeleton` (khung xám cho 4 ô số liệu + lịch, cùng kiểu `HistorySkeleton`), không hiện `StatisticsEmptyMonth`.
- [x] 2. Đang chuyển tháng (`refreshing`): giữ dữ liệu tháng cũ, làm mờ nhẹ (`opacity-60`) vùng nội dung; nút chuyển tháng vẫn bấm được.
- [x] 3. Lỗi: dòng chữ đỏ như trang Lịch sử + nút "Tải lại" ở tiêu đề. Mất kết nối Cloud (`connection.store`) thì disable "Tải lại".
- [x] 4. Chỉ hiện `StatisticsEmptyMonth` khi đã tải xong và tháng không có buổi.

### Task 7: Tài liệu

**Files:**

- Modify: `AGENTS.md`
- Modify: `.agents/ARCHITECTURE.md`

**Steps:**

- [x] 1. `AGENTS.md`: thêm `/statistics` vào cây thư mục và danh sách route (mục 10); thêm tiền tố `Statistics*` (mục 3) và hook `useStatisticPage` (mục 2); ghi `src/libs/enum/` (enum `QueryKey`) vào mục 5.
- [x] 2. `ARCHITECTURE.md`: mô tả route `/statistics`, query `['sessions', 'sessions-month', month]` và lý do không dùng `initialData`, cách tính bảng xếp hạng (chỉ `REGULAR`, quyết định #2–#4).
- [x] 3. Xóa `docs/mockups/` (ảnh chụp và HTML thử nghiệm, không còn dùng).

### Task 8: Kiểm tra

**Steps:**

- [x] 1. `npx next typegen && npx tsc --noEmit -p .`, `pnpm lint`, `pnpm format`.
- [ ] 2. Tạo dữ liệu thử trên local qua `/calculator` (không sửa database bằng tay): ít nhất 2 nhóm, 2 tháng khác nhau, có khách vãng lai, có 1 thành viên bị xóa khỏi nhóm sau khi đã chơi, và 1 nhóm bị xóa.
- [x] 3. Đối chiếu bảng xếp hạng với SQL trên local:
  ```sql
  select s.group_name, sp.name, count(*) as so_buoi
  from sessions s
  join session_players sp on sp.session_id = s.id
  where s.iso_date >= '2026-11-01' and s.iso_date < '2026-12-01'
    and sp.type = 'REGULAR'
  group by s.group_name, sp.player_id, sp.name
  order by s.group_name, so_buoi desc;
  ```
  và 4 ô số liệu với `count(*)`, `sum(total_cost)`, `sum(shuttles_used)` của cùng khoảng ngày.
- [x] 4. Kiểm tra trên trình duyệt (khổ 1280px và 390px):
  - Chuyển tháng trước / sau, tháng trống, lọc từng nhóm, bấm ngày trên lịch.
  - Lưu buổi mới ở `/calculator` → quay lại `/statistics` thấy số liệu mới.
  - Xóa 1 buổi ở `/history` → số liệu tháng giảm ngay.
  - Tắt Docker / Supabase → hiện lỗi, không bị treo ở khung xám.
