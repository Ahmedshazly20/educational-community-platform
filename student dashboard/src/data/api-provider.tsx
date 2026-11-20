import React, { createContext, useContext, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { APP_CONFIG } from '../lib/config';
import type { StudentApi } from './client';
import { MockStudentApi } from './mock/mock-api';
import { SupabaseStudentApi } from './supabase/supabase-api';

const StudentApiContext = createContext<StudentApi | null>(null);

function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 20_000,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(createAppQueryClient);

  const api = useMemo<StudentApi>(() => {
    if (APP_CONFIG.dataMode === 'supabase') {
      return new SupabaseStudentApi();
    }
    return new MockStudentApi();
  }, []);

  return (
    <StudentApiContext.Provider value={api}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </StudentApiContext.Provider>
  );
}

export function useStudentApi(): StudentApi {
  const ctx = useContext(StudentApiContext);
  if (!ctx) {
    throw new Error('useStudentApi must be used within AppDataProvider');
  }
  return ctx;
}
