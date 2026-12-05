import { EQueryKey } from '@/enum/query-key.enum';
import { MemberTitleApi } from '@/libs/supabase';
import type { TMemberTitle, TMemberTitleSave } from '@/types/member-title.type';
import type { PermissionKey } from '@/types/permission.type';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** Lấy toàn bộ danh sách chức danh kèm quyền của từng chức danh. */
export function useQueryMemberTitles() {
  return useQuery<TMemberTitle[], Error, TMemberTitle[]>({
    queryKey: [EQueryKey.MEMBER_TITLES],
    queryFn: () => MemberTitleApi.fetchAll(),
    initialData: [],
    initialDataUpdatedAt: 0,
  });
}

export interface TSaveMemberTitleInput {
  title: TMemberTitleSave;
  permissionKeys: PermissionKey[];
}

/** Tạo mới hoặc ghi đè 1 chức danh kèm toàn bộ quyền, rồi tải lại chức danh, nhóm và liên kết. */
export function useMutateSaveMemberTitle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: [EQueryKey.MEMBER_TITLES, EQueryKey.MEMBER_TITLES_SAVE],
    mutationFn: ({ title, permissionKeys }: TSaveMemberTitleInput) => MemberTitleApi.save(title, permissionKeys),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.MEMBER_TITLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.MEMBERSHIPS] }),
      ]),
  });
}

/** Xóa hẳn 1 chức danh. Database tự đưa `members.title_id` về `null`, nên tải lại cả danh sách nhóm và liên kết. */
export function useMutateDeleteMemberTitle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: [EQueryKey.MEMBER_TITLES, EQueryKey.MEMBER_TITLES_DELETE],
    mutationFn: (id: string) => MemberTitleApi.delete(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.MEMBER_TITLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.MEMBERSHIPS] }),
      ]),
  });
}
