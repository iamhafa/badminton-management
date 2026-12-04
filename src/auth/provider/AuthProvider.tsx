'use client';

import { ProfileApi } from '@/libs/supabase';
import type { TMembershipWithTitlePermissions } from '@/libs/supabase/api/profile.api';
import { SupabaseClientApi } from '@/libs/supabase/client/supabase.client';
import type { TProfile } from '@/types/profile.type';
import type { PermissionKey } from '@/types/permission.type';
import type { TRole } from '@/types/role.type';
import { AbilityProvider } from '@casl/react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { isNil } from 'lodash';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { defineAbilityFor, type AppAbility } from '../casl/ability';

export interface AuthContextValue {
  user?: User;
  profile?: TProfile;
  role?: TRole;
  /** Vai trò hệ thống là Quản trị viên (`roles.is_admin`). */
  isAdmin: boolean;
  /** Liên kết của tài khoản với thành viên các nhóm, kèm quyền Phạm vi nhóm của chức danh. */
  memberships: TMembershipWithTitlePermissions[];
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient: QueryClient = useQueryClient();
  const [user, setUser] = useState<User | undefined>(undefined);
  const [profile, setProfile] = useState<TProfile | undefined>(undefined);
  const [role, setRole] = useState<TRole | undefined>(undefined);
  const [memberships, setMemberships] = useState<TMembershipWithTitlePermissions[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadUserProfile = useCallback(async (nextUser?: User) => {
    setUser(nextUser);

    if (!nextUser) {
      setProfile(undefined);
      setRole(undefined);
      setMemberships([]);
      return;
    }

    try {
      const [data, nextMemberships] = await Promise.all([
        ProfileApi.fetchByUserId(nextUser.id),
        ProfileApi.fetchMembershipsByUserId(nextUser.id),
      ]);
      if (data) {
        const { roles: linkedRole, ...profileRow } = data;
        setProfile(profileRow);
        setRole(linkedRole);
        setMemberships(nextMemberships);
      } else {
        setProfile(undefined);
        setRole(undefined);
        setMemberships([]);
      }
    } catch {
      setProfile(undefined);
      setRole(undefined);
      setMemberships([]);
    }
  }, []);

  useEffect(() => {
    let mounted: boolean = true;

    const {
      data: { subscription },
    } = SupabaseClientApi.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      if (!mounted) return;

      setTimeout(() => {
        if (!mounted) return;
        void loadUserProfile(session?.user).finally(() => {
          if (mounted) setIsLoading(false);
        });
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<void> => {
      const { data, error } = await SupabaseClientApi.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      await loadUserProfile(data.user);
    },
    [loadUserProfile],
  );

  const signOut = useCallback(async (): Promise<void> => {
    const { error } = await SupabaseClientApi.auth.signOut();
    if (error) throw error;

    setUser(undefined);
    setProfile(undefined);
    setRole(undefined);
    setMemberships([]);
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const isAdmin: boolean = Boolean(role?.is_admin);

  const ability: AppAbility = useMemo(
    () =>
      defineAbilityFor({
        userId: user?.id,
        isAdmin,
        rolePermissionKeys: (role?.role_permissions ?? []).map((rp) => rp.permission_key as PermissionKey),
        memberships: memberships.map((m) => ({ groupId: m.group_id, titlePermissionKeys: m.title_permissions })),
      }),
    [user?.id, isAdmin, role, memberships],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      isAdmin,
      memberships,
      isAuthenticated: !isNil(user),
      isLoading,
      signIn,
      signOut,
    }),
    [user, profile, role, isAdmin, memberships, isLoading, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      <AbilityProvider value={ability}>{children}</AbilityProvider>
    </AuthContext.Provider>
  );
}
