'use client';

import { ProfileApi } from '@/libs/supabase';
import { SupabaseClientApi } from '@/libs/supabase/client/supabase.client';
import type { TProfile } from '@/types/profile.type';
import type { TRole } from '@/types/role.type';
import { AbilityProvider } from '@casl/react';
import type { User } from '@supabase/supabase-js';
import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { isNull } from 'lodash';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildAbilityForPermissions, type AppAbility } from '../casl/ability';

export interface AuthContextValue {
  user: User | null;
  profile: TProfile | null;
  role: TRole | null;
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
  const [isLoading, setIsLoading] = useState(true);

  const loadUserProfile = useCallback(async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setProfile(null);
      setRole(null);
      return;
    }

    try {
      const data = await ProfileApi.fetchByUserId(nextUser.id);
      if (data) {
        const { roles: linkedRole, ...profileRow } = data;
        setProfile(profileRow);
        setRole(linkedRole ?? null);
      } else {
        setProfile(null);
        setRole(null);
      }
    } catch {
      setProfile(null);
      setRole(null);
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
    await queryClient.invalidateQueries();
  }, [queryClient]);

  const ability = useMemo<AppAbility>(() => {
    return buildAbilityForPermissions(role?.permissions ?? []);
  }, [role]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role,
      ability,
      isAuthenticated: !isNull(user),
      isLoading,
      signIn,
      signOut,
    }),
    [user, profile, role, ability, isLoading, signIn, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      <AbilityProvider value={ability}>{children}</AbilityProvider>
    </AuthContext.Provider>
  );
}
