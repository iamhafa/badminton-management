# Thiết kế Đăng nhập Email/Mật khẩu, Hybrid RLS & Trang `/login`

**Ngày:** 2026-11-28  
**Trạng thái:** Chờ phê duyệt

---

## 1. Mục tiêu & Mô hình truy cập (Hybrid)

Ứng dụng hoạt động theo mô hình **Hybrid** để vừa tiện tra cứu cho toàn CLB, vừa bảo vệ dữ liệu ghi/sửa:
- **Khách (Chưa đăng nhập)**:
  - Xem tự do **Thống kê** (`/statistics`) và **Lịch sử buổi chơi** (`/history`) ở chế độ chỉ đọc.
  - Không thấy hoặc không thao tác được các chức năng ghi/sửa (ẩn menu *Tính tiền*, *Cài đặt*; ẩn nút *Đánh dấu đã trả* và *Xóa buổi chơi* trên Lịch sử).
- **Thành viên có tài khoản (Đã đăng nhập bằng Email/Mật khẩu)**:
  - Quyền thao tác quyết định bởi `roles.permissions` gắn với tài khoản qua bảng `public.profiles`.
  - Giai đoạn đầu tắt đăng ký tự do (*Disable Signups* trên Supabase Dashboard hoặc chỉ Admin tạo tài khoản trên Supabase Dashboard) để giữ hệ thống gọn nhẹ, an toàn.

---

## 2. Kiến trúc Database (Supabase Migration)

### 2.1. Bảng `public.profiles` (Best Practice ánh xạ 1-1 `auth.users`)
| Cột | Kiểu | Ràng buộc / Ghi chú |
|---|---|---|
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` |
| `email` | `text` | `NOT NULL` |
| `display_name` | `text` | `NULL` (tên hiển thị trên Sidebar) |
| `role_id` | `text` | `REFERENCES public.roles(id) ON DELETE SET NULL` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` (trigger `set_updated_at`) |

- **Trigger tự động đồng bộ (`on_auth_user_created`)**:
  - `AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user()` (`SECURITY DEFINER SET search_path = ''`).
  - Tự động chèn dòng mới vào `public.profiles` (`id`, `email`, `display_name` lấy từ `raw_user_meta_data`).

### 2.2. Hàm helper kiểm tra quyền & Hybrid RLS
- Tạo hàm SQL `public.has_permission(p_permission text) returns boolean`:
  - Kiểm tra `auth.uid()` có dòng trong `public.profiles` liên kết `public.roles` mà `p_permission = ANY(roles.permissions)`.
- **Cập nhật RLS Policies trên toàn bộ bảng**:
  - **Đọc (`SELECT`)**: Giữ công khai (`USING (true)`) cho `sessions`, `session_players`, `groups`, `members`, `courts`, `shuttlecocks`, `roles` (đảm bảo khách xem được Thống kê & Lịch sử, và hiển thị đúng huy hiệu Role).
  - **`public.profiles`**:
    - `SELECT`: Tài khoản xem được hồ sơ của chính mình (`auth.uid() = id`), hoặc tài khoản có quyền `role:manage` xem được toàn bộ danh sách tài khoản.
    - `UPDATE`: Chỉ tài khoản có quyền `role:manage` mới được cập nhật `role_id` và `display_name` của người dùng (hoặc chính chủ chỉ được sửa `display_name`, **tuyệt đối không tự sửa `role_id`**).
  - **Ghi / Sửa / Xóa (`INSERT`, `UPDATE`, `DELETE`) & RPCs**:
    - `sessions`, `session_players` & `save_session`: Yêu cầu `has_permission('session:write')` (riêng cập nhật thanh toán trên `session_players` cho phép `has_permission('payment:mark')` hoặc `has_permission('session:write')`).
    - `groups`, `members` & `save_group`: Yêu cầu `has_permission('group:manage')`.
    - `courts`: Yêu cầu `has_permission('court:manage')`.
    - `shuttlecocks` & `set_default_shuttlecock`: Yêu cầu `has_permission('shuttlecock:manage')`.
    - `roles`: Yêu cầu `has_permission('role:manage')`.

---

## 3. Kiến trúc Auth phía Frontend (Next.js)

1. **Kích hoạt Session trong `SupabaseClientApi`** (`src/libs/supabase/client/supabase.client.ts`):
   - Đổi `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: true`.
2. **Auth Provider, Store & CASL Ability (`@casl/ability`, `@casl/react`)**:
   - Lắng nghe `supabase.auth.onAuthStateChange` và tải `profile` + `role` (`permissions`) từ `public.profiles` join `roles`.
   - Ánh xạ `role.permissions` (`PermissionKey[]`) sang `AppAbility` (`AbilityBuilder<PureAbility<[PermissionKey, 'App']>>` hoặc `<Can I="session:write" a="App">`) qua `AbilityContext` (`createContextualCan`).
   - Cung cấp `user`, `profile`, `role`, `ability`, `isAuthenticated`, `isLoading`, `signIn(email, password)`, `signOut()`.
3. **Phân quyền trên giao diện (Sidebar, Routes & Actions)**:
   - **`AppSidebar.tsx`**:
     - Khách chưa đăng nhập chỉ thấy mục *Thống kê* và *Lịch sử buổi chơi*; phần footer hiển thị nút **Đăng nhập quản trị** (`/login`).
     - Người đã đăng nhập thấy các mục menu tương ứng với `can(...)`, kèm tên/email, `RoleBadge` và nút **Đăng xuất**.
   - **Route Guard nhẹ**: Nếu khách truy cập trực tiếp `/calculator` hoặc `/settings/*` (hoặc thiếu quyền), hiển thị thẻ thông báo rõ ràng kèm nút chuyển sang `/login` hoặc quay về `/statistics`.
   - **`HistorySessionCard.tsx`**: Ẩn nút *Đánh dấu đã trả* nếu `!can('payment:mark')`, ẩn nút *Xóa* nếu `!can('session:write')`.
   - *(Tùy chọn mở rộng)* Màn hình `/settings/users` (chỉ hiện với `can('role:manage')`) để Admin gán `role_id` cho các tài khoản trong `public.profiles`.

---

## 4. Thiết kế giao diện trang `/login` (`/frontend-design`)

### 4.1. Định hướng thẩm mỹ & Tokens
- **Bối cảnh**: Ứng dụng nội bộ CLB Cầu Lông — lấy cảm hứng từ **sân thảm xanh lá và đường vạch sân hình học sắc nét**, gọn gàng, thực tế, tránh kiểu SaaS card chung chung.
- **Bảng màu**:
  - Court Green (Mặt sân chính): `#0a6c44`
  - Deep Court Emerald (Đậm / Hover): `#075334`
  - Shuttlecock Gold (Điểm nhấn logo): `#f6c343`
  - Chalk White (Nền form): `#ffffff`
  - Court Mist (Nền trang): `#f0f4f8`
  - Ink Charcoal (Chữ chính): `#111827`
- **Typography**: `Inter` (`--font-sans`), tiêu đề ngắn gọn đậm vừa phải, câu chữ tiếng Việt tự nhiên, không dùng chữ IN HOA trang trí thừa.

### 4.2. Bố cục (Layout)
```text
Desktop (>= 768px) — Split Court 2 cột cân đối trên nền #f0f4f8:
+----------------------------------+----------------------------------+
|  Mặt sân #0a6c44 + vạch sân SVG  |  Nền trắng #ffffff               |
|  [Logo cầu vàng]                 |                                  |
|  CLB Cầu Lông                    |  Đăng nhập quản trị              |
|  Tính tiền & quản lý sinh hoạt   |  Nhập email và mật khẩu được cấp |
|                                  |                                  |
|  • Xem Thống kê & Lịch sử không  |  Email                           |
|    cần đăng nhập.                |  [____________________________]  |
|                                  |  Mật khẩu                        |
|                                  |  [______________________ (👁) ]  |
|                                  |                                  |
|                                  |  [       Đăng nhập        ]      |
|                                  |  ← Quay lại xem Thống kê         |
+----------------------------------+----------------------------------+

Mobile (< 768px):
- Banner sân #0a6c44 gọn phía trên (Logo + CLB Cầu Lông)
- Khối form trắng phía dưới vừa khít 1 màn hình, nút bấm lớn dễ chạm.
```

- **Tương tác & Thông báo lỗi**:
  - Có nút bật/tắt hiện mật khẩu, trạng thái loading khi đang xác thực (`Đang đăng nhập...`).
  - Lỗi hiển thị trực tiếp, rõ nguyên nhân (*"Email hoặc mật khẩu không đúng"* thay vì báo lỗi kỹ thuật chung chung).
  - Route `/login` ẩn `AppSidebar` và `HeaderLayout` để tập trung hoàn toàn vào màn hình đăng nhập.
