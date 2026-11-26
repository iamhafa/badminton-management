import { EQueryKey } from '@/enums/query-key.enum';
import { RoleApi } from '@/libs/supabase';
import type { TRole, TRoleSave } from '@/types/role.type';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** Lấy toàn bộ danh sách vai trò. */
export function useQueryRoles() {
  return useQuery<TRole[], Error, TRole[]>({
    queryKey: [EQueryKey.ROLES],
    queryFn: () => RoleApi.fetchAll(),
    initialData: [],
    initialDataUpdatedAt: 0,
  });
}

/** Tạo mới hoặc ghi đè 1 vai trò, rồi tải lại danh sách vai trò và nhóm (thành viên). */
export function useSaveRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (role: TRoleSave) => RoleApi.save(role),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.ROLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
      ]),
  });
}

/** Xóa hẳn 1 vai trò. Database tự đưa `members.role_id` về `null`, nên tải lại cả danh sách nhóm. */
export function useDeleteRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => RoleApi.delete(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.ROLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
      ]),
  });
}
