import { EQueryKey } from '@/enum/query-key.enum';
import { RoleApi } from '@/libs/supabase';
import type { PermissionKey } from '@/types/permission.type';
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

export interface TSaveRoleInput {
  role: TRoleSave;
  permissionKeys: PermissionKey[];
}

/** Tạo mới hoặc ghi đè 1 vai trò kèm toàn bộ quyền, rồi tải lại vai trò, tài khoản và nhóm. */
export function useSaveRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ role, permissionKeys }: TSaveRoleInput) => RoleApi.save(role, permissionKeys),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.ROLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.PROFILES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
      ]),
  });
}

/** Xóa hẳn 1 vai trò. Database tự đưa `profiles.role_id` về `null`, nên tải lại cả danh sách tài khoản. */
export function useDeleteRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => RoleApi.delete(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.ROLES] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.PROFILES] }),
      ]),
  });
}
