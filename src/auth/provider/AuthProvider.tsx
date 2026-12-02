'use client';

import { ProfileApi } from '@/libs/supabase';
import type { TMembershipWithTitlePermissions } from '@/libs/supabase/api/profile.api';
import { SupabaseClientApi } from '@/libs/supabase/client/supabase.client';
import type { TProfile } from '@/types/profile.type';
import type { PermissionKey } from '@/types/permission.type';
import type { TRole } from '@/types/role.type';
import { AbilityProvider } from '@casl/react';
import type { User } from '@supabase/supabase-js';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { isNull } from 'lodash';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildAbility, type AppAbility } from '../casl/ability';

export interface AuthContextValue {
  user: User | null;
  profile: TProfile | null;
  role: TRole | null;
  /** Vai trò hệ thống là Quản trị viên (`roles.is_admin`). */
  isAdmin: boolean;
  /** Liên kết của tài khoản với thành viên các nhóm, kèm quyền Phạm vi nhóm của chức danh. */
  memberships: TMembershipWithTitlePermissions[];
  ability: AppAbility;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient: QueryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<TProfile | null>(null);
  const [role, setRole] = useState<TRole | null>(null);
  const [memberships, setMemberships] = useState<TMembershipWithTitlePermissions[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadUserProfile = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
      setRole(null);
      setMemberships([]);
      return;
    }

    try {
      const [data, nextMemberships] = await Promise.all([
        ProfileApi.fetchByUserId(nextUser.id),
        ProfileApi.fetchMembershipsByUserId(nextUser.id).catch(() => []),
      ]);
      if (data) {
        const { roles: linkedRole, ...profileRow } = data;
        setProfile(profileRow);
        setRole(linkedRole ?? null);
        setMemberships(nextMemberships);
      } else {
        setProfile(null);
        setRole(null);
        setMemberships([]);
      }
    } catch {
      setProfile(null);
      setRole(null);
      setMemberships([]);
    }
  }, []);

  useEffect(() => {
    let mounted: boolean = true;

    async function initAuth() {
      try {
        const {
          data: { session },
        } = await SupabaseClientApi.auth.getSession();
        if (mounted) {
          await loadUserProfile(session?.user ?? null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    void initAuth();

    const {
      data: { subscription },
    } = SupabaseClientApi.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      void loadUserProfile(session?.user ?? null).finally(() => {
        if (mounted) setIsLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const { data, error } = await SupabaseClientApi.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
      await loadUserProfile(data.user ?? null);
    },
    [loadUserProfile],
  );

  const signOut = useCallback(async () => {
    const { error } = await SupabaseClientApi.auth.signOut();
    if (error) throw error;

    setUser(null);
    setProfile(null);
    setRole(null);
    setMemberships([]);
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const isAdmin: boolean = Boolean(role?.is_admin);

  const ability = useMemo<AppAbility>(
    () =>
      buildAbility({
        isAdmin,
        rolePermissionKeys: (role?.role_permissions ?? []).map((rp) => rp.permission_key as PermissionKey),
        memberships: memberships.map((m) => ({ groupId: m.group_id, titlePermissionKeys: m.title_permissions })),
      }),
    [isAdmin, role, memberships],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      isAdmin,
      memberships,
      ability,
      isAuthenticated: !isNull(user),
      isLoading,
      signIn,
      signOut,
    }),
    [user, profile, role, isAdmin, memberships, ability, isLoading, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      <AbilityProvider value={ability}>{children}</AbilityProvider>
    </AuthContext.Provider>
  );
}
