import { useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { useStudentApi } from '../../data/api-provider';
import { queryKeys } from '../../data/query-keys';
import { computeAccessState, type ComputedAccessState } from '../../lib/access';
import { answerQueue } from '../../lib/answer-queue';
import { AppError, normalizeError } from '../../lib/errors';

interface SessionLockStore {
  sessionReplaced: boolean;
  setSessionReplaced: (val: boolean) => void;
}

export const useSessionLockStore = create<SessionLockStore>((set) => ({
  sessionReplaced: false,
  setSessionReplaced: (val) => set({ sessionReplaced: val }),
}));

export function triggerSessionReplacedIfApplicable(err: unknown): boolean {
  const normalized = normalizeError(err);
  if (normalized.code === 'SESSION_REPLACED') {
    useSessionLockStore.getState().setSessionReplaced(true);
    return true;
  }
  return false;
}

export function useSessionContext() {
  const api = useStudentApi();
  return useQuery({
    queryKey: queryKeys.session,
    queryFn: () => api.getSessionContext(),
    staleTime: 15_000,
  });
}

export function useReferenceData() {
  const api = useStudentApi();
  return useQuery({
    queryKey: queryKeys.reference,
    queryFn: () => api.getReferenceData(),
    staleTime: 300_000,
  });
}

export function useSubscriptions(enabled: boolean) {
  const api = useStudentApi();
  return useQuery({
    queryKey: queryKeys.subscriptions,
    queryFn: async () => {
      try {
        return await api.getMySubscriptions();
      } catch (err) {
        triggerSessionReplacedIfApplicable(err);
        throw err;
      }
    },
    enabled,
  });
}

export function useAccessState(): {
  access: ComputedAccessState | null;
  isLoading: boolean;
} {
  const sessionQuery = useSessionContext();
  const refQuery = useReferenceData();
  const profile = sessionQuery.data?.profile ?? null;
  const subsQuery = useSubscriptions(Boolean(profile));

  if (!profile || !refQuery.data) {
    return {
      access: null,
      isLoading: sessionQuery.isLoading || refQuery.isLoading || (Boolean(profile) && subsQuery.isLoading),
    };
  }

  return {
    access: computeAccessState(profile, subsQuery.data ?? [], refQuery.data.terms),
    isLoading: subsQuery.isLoading,
  };
}

export function useLogout() {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const setSessionReplaced = useSessionLockStore((s) => s.setSessionReplaced);

  return useCallback(async () => {
    try {
      await api.signOut();
    } finally {
      answerQueue.clearAll();
      setSessionReplaced(false);
      queryClient.clear();
    }
  }, [api, queryClient, setSessionReplaced]);
}

export function useSessionGuard(enabled: boolean) {
  const api = useStudentApi();
  const queryClient = useQueryClient();
  const setSessionReplaced = useSessionLockStore((s) => s.setSessionReplaced);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const check = async () => {
      try {
        const valid = await api.isSessionCurrent();
        if (!cancelled && !valid) {
          setSessionReplaced(true);
        }
      } catch (err) {
        if (err instanceof AppError && err.code === 'SESSION_REPLACED') {
          if (!cancelled) setSessionReplaced(true);
        }
      }
    };

    const interval = window.setInterval(() => {
      void check();
    }, 30_000);

    const onFocus = () => {
      void check();
    };
    window.addEventListener('focus', onFocus);

    const unsubAuth = api.onAuthStateChange((signedIn) => {
      if (!signedIn) {
        queryClient.clear();
      }
    });

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      unsubAuth();
    };
  }, [api, enabled, queryClient, setSessionReplaced]);
}
