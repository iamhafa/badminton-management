'use client';

import { EQueryKey } from '@/enum/query-key.enum';
import { useQueryMyMemberships, useQueryMyProfile } from '@/hook/use-query-profile';
import { SupabaseClientApi } from '@/libs/supabase/client/supabase.client';
import { GLOBAL_PERMISSION_KEYS, type PermissionKey } from '@/types/permission.type';
import type { TProfile } from '@/types/profile.type';
import type { TRole } from '@/types/role.type';
import { AbilityProvider } from '@casl/react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { isNil, omit } from 'lodash';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defineAbilityFor, type AppAbility } from '../casl/ability';
import { TMembershipWithTitlePermissions } from '@/types/player.type';

export interface AuthContextValue {
  user?: User;
  profile?: TProfile;
  role?: TRole;
  /** Các liên kết thành viên của tài khoản (nhóm + chức danh), rỗng khi chưa đăng nhập. */
  memberships: TMembershipWithTitlePermissions[];
  isAuthenticated: boolean;
  isLoading: boolean;
  profileError: Error | null;
  retryProfile: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/** Mảng rỗng cố định để `useMemo` của context không đổi tham chiếu khi chưa có dữ liệu. */
const EMPTY_MEMBERSHIPS: TMembershipWithTitlePermissions[] = [];
export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient: QueryClient = useQueryClient();
  const [user, setUser] = useState<User | undefined>(undefined);
  const [authReady, setAuthReady] = useState<boolean>(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = SupabaseClientApi.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user);
      setAuthReady(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const profileQuery = useQueryMyProfile(user?.id);
  const membershipsQuery = useQueryMyMemberships(user?.id);

  const profile: TProfile | undefined = useMemo(
    () => (!isNil(profileQuery.data) ? omit(profileQuery.data, 'roles') : undefined),
    [profileQuery.data],
  );
  const role: TRole | undefined = profileQuery.data?.roles;
  const isAdmin: boolean = Boolean(role?.is_admin);
  const isLoading: boolean = !authReady || (!isNil(user) && (profileQuery.isPending || membershipsQuery.isPending));
  const profileError: Error | null = !isNil(user) ? (profileQuery.error ?? membershipsQuery.error) : null;

  const { refetch: refetchProfile } = profileQuery;
  const { refetch: refetchMemberships } = membershipsQuery;
  const retryProfile = useCallback(() => {
    void refetchProfile();
    void refetchMemberships();
  }, [refetchProfile, refetchMemberships]);

  const signIn = useCallback(async (email: string, password: string): Promise<void> => {
    const { error } = await SupabaseClientApi.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    const { error } = await SupabaseClientApi.auth.signOut();
    if (error) throw error;

    setUser(undefined);
    queryClient.removeQueries({ queryKey: [EQueryKey.PROFILES] });
    queryClient.removeQueries({ queryKey: [EQueryKey.MEMBERSHIPS] });
    queryClient.removeQueries({ queryKey: [EQueryKey.ROLES] });
    queryClient.removeQueries({ queryKey: [EQueryKey.MEMBER_TITLES] });
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const memberships: TMembershipWithTitlePermissions[] = membershipsQuery.data ?? EMPTY_MEMBERSHIPS;

  // Admin luôn có đủ khóa toàn hệ thống; vai trò khác lấy khóa từ `role_permissions`.
  const rolePermissionKeys: PermissionKey[] = useMemo(() => {
    if (isAdmin) return GLOBAL_PERMISSION_KEYS;
    const rolePermissions = role?.role_permissions ?? [];
    const keys: PermissionKey[] = rolePermissions.map((rolePermission) => rolePermission.permission_key);

    return keys;
  }, [isAdmin, role]);

  // Khóa Phạm vi nhóm chỉ đến từ Chức danh của thành viên đã liên kết, tính theo từng nhóm.
  const abilityMemberships = useMemo(
    () =>
      memberships.map((membership) => {
        const titlePermissions = membership.member_titles?.title_permissions ?? [];
        const titlePermissionKeys: PermissionKey[] = titlePermissions.map((titlePermission) => titlePermission.permission_key);

        return {
          groupId: membership.group_id,
          titlePermissionKeys,
        };
      }),
    [memberships],
  );

  const ability: AppAbility = useMemo(
    () =>
      defineAbilityFor({
        userId: user?.id,
        roleId: role?.id,
        isAdmin,
        rolePermissionKeys,
        memberships: abilityMemberships,
      }),
    [user?.id, role?.id, isAdmin, rolePermissionKeys, abilityMemberships],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      memberships,
      isAuthenticated: !isNil(user),
      isLoading,
      profileError,
      retryProfile,
      signIn,
      signOut,
    }),
    [user, profile, role, memberships, isLoading, profileError, retryProfile, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      <AbilityProvider value={ability}>{children}</AbilityProvider>
    </AuthContext.Provider>
  );
}
