import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.string().trim().min(1, 'Nhập email đăng nhập').email('Email không đúng định dạng'),
  password: z.string().min(1, 'Nhập mật khẩu'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
