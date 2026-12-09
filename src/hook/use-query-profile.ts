import { EQueryKey } from '@/enum/query-key.enum';
import { ProfileApi } from '@/libs/supabase';
import type { TMembership } from '@/types/permission.type';
import { TMembershipWithTitlePermissions } from '@/types/player.type';
import type { TProfileWithRole } from '@/types/profile.type';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isNil } from 'lodash';

/** Lấy danh sách tài khoản đăng nhập kèm vai trò (chỉ người có quyền `role:manage` thấy đủ). */
export function useQueryProfiles() {
  return useQuery<TProfileWithRole[], Error, TProfileWithRole[]>({
    queryKey: [EQueryKey.PROFILES],
    queryFn: () => ProfileApi.fetchAll(),
    initialData: [],
    initialDataUpdatedAt: 0,
  });
}

/** Lấy mọi liên kết tài khoản <-> thành viên kèm hồ sơ (email) tài khoản. */
export function useQueryMemberships() {
  return useQuery<TMembership[], Error, TMembership[]>({
    queryKey: [EQueryKey.MEMBERSHIPS],
    queryFn: () => ProfileApi.fetchMemberships(),
    initialData: [],
    initialDataUpdatedAt: 0,
  });
}

/** Hồ sơ và vai trò (kèm quyền) của tài khoản đang đăng nhập. Chỉ chạy khi đã có `userId`. */
export function useQueryMyProfile(userId?: string) {
  return useQuery<TProfileWithRole | null, Error>({
    queryKey: [EQueryKey.PROFILES, 'me', userId],
    queryFn: () => ProfileApi.fetchByUserId(userId!),
    enabled: !isNil(userId),
  });
}

/** Các liên kết thành viên của tài khoản đang đăng nhập, kèm nhóm, chức danh và quyền của chức danh. Chỉ chạy khi đã có `userId`. */
export function useQueryMyMemberships(userId?: string) {
  return useQuery<TMembershipWithTitlePermissions[], Error>({
    queryKey: [EQueryKey.MEMBERSHIPS, 'me', userId],
    queryFn: () => ProfileApi.fetchMembershipsByUserId(userId!),
    enabled: !isNil(userId),
  });
}

export interface TLinkMemberInput {
  memberId: string;
  /** `null` = gỡ liên kết. */
  profileId: string | null;
}

/** Liên kết hoặc gỡ liên kết 1 thành viên với 1 tài khoản, rồi tải lại liên kết và nhóm (thành viên). */
export function useMutateLinkMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [EQueryKey.MEMBERSHIPS, EQueryKey.MEMBERSHIPS_LINK_MEMBER],
    mutationFn: ({ memberId, profileId }: TLinkMemberInput) => ProfileApi.linkMember(memberId, profileId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: [EQueryKey.MEMBERSHIPS] }),
        queryClient.invalidateQueries({ queryKey: [EQueryKey.GROUPS] }),
      ]),
  });
}

export interface TUpdateProfileRoleInput {
  userId: string;
  /** `null` = bỏ vai trò (tài khoản chỉ được xem). */
  roleId: string | null;
}

/** Đổi vai trò của 1 tài khoản rồi tải lại danh sách tài khoản. */
export function useMutateUpdateProfileRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, roleId }: TUpdateProfileRoleInput) => ProfileApi.updateRole(userId, roleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [EQueryKey.PROFILES] }),
  });
}
