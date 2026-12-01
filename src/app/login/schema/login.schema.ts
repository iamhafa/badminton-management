import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z.email('Email không đúng định dạng').trim().min(1, 'Nhập email đăng nhập'),
  password: z.string().min(1, 'Nhập mật khẩu'),
});

export type LoginFormValues = z.infer<typeof loginFormSchema>;
