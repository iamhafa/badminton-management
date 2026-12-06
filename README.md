This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## GitHub Actions (Supabase)

| Workflow | File | Kích hoạt | Mục đích |
| :--- | :--- | :--- | :--- |
| **Supabase Migrate Production** | `.github/workflows/supabase-migrate.yml` | Push vào `main` có thay đổi trong `supabase/migrations/**`, hoặc chạy tay (`workflow_dispatch`) | Tự động đẩy migration mới lên database production (`supabase db push --remote --yes`). Types (`database.type.ts`) vẫn sinh ở local qua `pnpm db:sync:local` và commit cùng migration. |
| **Supabase keep-alive** | `.github/workflows/supabase-keepalive.yml` | Mỗi 3 ngày lúc `01:17 UTC` (`08:17` giờ VN), hoặc chạy tay (`workflow_dispatch`) | Truy vấn 1 dòng bảng `sessions` để giữ project Supabase gói miễn phí không bị tạm dừng. |

### Repository Secrets cần cấu hình

Thêm tại `Settings → Secrets and variables → Actions → Repository secrets`:

- `SUPABASE_ACCESS_TOKEN`: Personal Access Token từ Supabase Dashboard (`Account → Access Tokens`) — dùng cho `supabase-migrate`.
- `SUPABASE_DB_PASSWORD`: Mật khẩu database production — dùng cho `supabase-migrate`.
- `SUPABASE_PROJECT_REF`: Project ref (`iubovgfhnwktfpegqknx`) — dùng cho `supabase-migrate`.
- `SUPABASE_URL`: URL project Supabase (giống `NEXT_PUBLIC_SUPABASE_URL`) — dùng cho `supabase-keepalive`.
- `SUPABASE_PUBLISHABLE_KEY`: Publishable key (giống `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) — dùng cho `supabase-keepalive`.
