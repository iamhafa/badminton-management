import { z } from 'zod';

export const memberFormSchema = z.object({
  name: z.string().trim().min(1, 'Nhập tên thành viên'),
  gender: z.enum(['MALE', 'FEMALE']),
  title_id: z.string(),
});

export type MemberDraft = z.infer<typeof memberFormSchema>;
