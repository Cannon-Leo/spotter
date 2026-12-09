'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';

/**
 * Client-side auth state. TanStack Query owns the session because it is server
 * state: the source of truth is the HttpOnly session cookie and the member row,
 * never a value kept in component state.
 */
export interface AuthMember {
  id: string;
  memberNumber?: string;
  name?: string;
  email?: string | null;
  effectiveTier: 'Basic' | 'Premium';
  membershipStatus?: 'ACTIVE' | 'GRACE' | 'EXPIRED' | 'CANCELLED';
  profileCompleted?: boolean;
  hasAvatar?: boolean;
  avatarUrl?: string | null;
  nameChangesUsed?: number;
  nameChangesRemaining?: number;
  nameChangeWindowEndsAt?: string | null;
  deletionScheduledFor?: string | null;
  lastActiveAt?: number;
}

export interface AuthSessionResponse {
  authenticated: boolean;
  member: AuthMember | null;
  error?: string;
}

export const authQueryKeys = {
  all: ['auth'] as const,
  session: () => [...authQueryKeys.all, 'session'] as const,
};

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  return res.json().catch(() => null);
}

async function fetchAuthSession(): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/session', { cache: 'no-store' });
  const data = await readJson(res);

  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Your session could not be read.'
    );
  }

  return data as unknown as AuthSessionResponse;
}

/** Reads the current session through TanStack Query. */
export function useAuthSession() {
  return useQuery({
    queryKey: authQueryKeys.session(),
    queryFn: fetchAuthSession,
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/**
 * Writes a partial member update into the cached session, so profile and
 * deletion changes appear everywhere without a second round trip.
 */
export function useUpdateAuthMember() {
  const queryClient = useQueryClient();

  return (patch: Partial<AuthMember>) => {
    queryClient.setQueryData<AuthSessionResponse>(
      authQueryKeys.session(),
      (previous) => {
        if (!previous?.authenticated || !previous.member) return previous;
        return {
          ...previous,
          member: { ...previous.member, ...patch },
        };
      }
    );
  };
}

export interface LoginInput {
  email: string;
  pin: string;
  deviceId: string;
}

interface LoginResponse {
  success: true;
  member: AuthMember;
}

export type LoginMutation = UseMutationResult<LoginResponse, Error, LoginInput>;

/** FR-6: login mutates server state, so it is a TanStack mutation. */
export function useLoginMutation(): LoginMutation {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: LoginInput) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Those details do not match our records.'
        );
      }

      return data as unknown as LoginResponse;
    },
    onSuccess: () => {
      // The login response is a summary. Refetch the full session after the
      // redirect so every field comes from the private member read.
      queryClient.invalidateQueries({ queryKey: authQueryKeys.session() });
    },
  });
}

export interface ActivateInput {
  code: string;
  email: string;
  pin: string;
  privacyAccepted: boolean;
  deviceId: string;
}

interface ActivateResponse {
  success: true;
  member: AuthMember;
}

export function useActivateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: ActivateInput) => {
      const res = await fetch('/api/auth/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'That code is not valid. Ask the front desk for a new one.'
        );
      }

      return data as unknown as ActivateResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: authQueryKeys.session() });
    },
  });
}

/**
 * Logout clears every cached query, not just the session. Private member data
 * must not survive in memory after the server revokes the session.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string' ? data.error : 'Sign out failed.'
        );
      }
    },
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData<AuthSessionResponse>(authQueryKeys.session(), {
        authenticated: false,
        member: null,
      });
    },
  });
}

interface DeletionResponse {
  success: true;
  deletionScheduledFor: string;
}

export function useRequestAccountDeletionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (pin: string) => {
      const res = await fetch('/api/account/deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'We could not schedule the deletion just now.'
        );
      }

      return data as unknown as DeletionResponse;
    },
    onSuccess: (data) => {
      queryClient.setQueryData<AuthSessionResponse>(
        authQueryKeys.session(),
        (previous) => {
          if (!previous?.authenticated || !previous.member) return previous;
          return {
            ...previous,
            member: {
              ...previous.member,
              deletionScheduledFor: data.deletionScheduledFor,
            },
          };
        }
      );
    },
  });
}

export function useCancelAccountDeletionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/account/deletion', { method: 'DELETE' });
      const data = await readJson(res);

      if (!res.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'We could not cancel the deletion just now.'
        );
      }
    },
    onSuccess: () => {
      queryClient.setQueryData<AuthSessionResponse>(
        authQueryKeys.session(),
        (previous) => {
          if (!previous?.authenticated || !previous.member) return previous;
          return {
            ...previous,
            member: { ...previous.member, deletionScheduledFor: null },
          };
        }
      );
    },
  });
}
