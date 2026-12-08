'use client';

import { EQueryKey } from '@/enum/query-key.enum';
import { ProfileApi } from '@/libs/supabase';
import type { TMembershipWithTitlePermissions } from '@/libs/supabase/api/profile.api';
import { SupabaseClientApi } from '@/libs/supabase/client/supabase.client';
import { GLOBAL_PERMISSION_KEYS, type PermissionKey } from '@/types/permission.type';
import type { TProfile, TProfileWithRole } from '@/types/profile.type';
import type { TRole } from '@/types/role.type';
import { AbilityProvider } from '@casl/react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { isNil, omit } from 'lodash';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defineAbilityFor, type AppAbility } from '../casl/ability';

export interface AuthContextValue {
  user?: User;
  profile?: TProfile;
  role?: TRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  profileError: Error | null;
  retryProfile: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient: QueryClient = useQueryClient();
  const [user, setUser] = useState<User | undefined>(undefined);
  const [authReady, setAuthReady] = useState<boolean>(false);

  useEffect(() => {
    const {
      data: { subscription },
    } = SupabaseClientApi.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setUser(session?.user);
      setAuthReady(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const profileQuery = useQuery<TProfileWithRole | null, Error>({
    queryKey: [EQueryKey.PROFILES, 'me', user?.id],
    queryFn: () => ProfileApi.fetchByUserId(user!.id),
    enabled: !isNil(user?.id),
  });

  const membershipsQuery = useQuery<TMembershipWithTitlePermissions[], Error>({
    queryKey: [EQueryKey.MEMBERSHIPS, 'me', user?.id],
    queryFn: () => ProfileApi.fetchMembershipsByUserId(user!.id),
    enabled: !isNil(user?.id),
  });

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

  const ability: AppAbility = useMemo(
    () =>
      defineAbilityFor({
        userId: user?.id,
        roleId: role?.id,
        isAdmin,
        // Admin luôn có đủ khóa toàn hệ thống; khóa Phạm vi nhóm chỉ đến từ Chức danh (`memberships`).
        rolePermissionKeys: isAdmin
          ? GLOBAL_PERMISSION_KEYS
          : (role?.role_permissions ?? []).map((rp) => rp.permission_key as PermissionKey),
        memberships: (membershipsQuery.data ?? []).map((m) => ({
          groupId: m.group_id,
          titlePermissionKeys: m.title_permissions,
        })),
      }),
    [user?.id, role, isAdmin, membershipsQuery.data],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      isAuthenticated: !isNil(user),
      isLoading,
      profileError,
      retryProfile,
      signIn,
      signOut,
    }),
    [user, profile, role, isLoading, profileError, retryProfile, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      <AbilityProvider value={ability}>{children}</AbilityProvider>
    </AuthContext.Provider>
  );
}
