import React, { createContext, useContext, useMemo } from 'react';
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import {
  type StudentApi,
  MockStudentApi,
  SupabaseStudentApi,
} from '@thanaweya/student-core';
import { SecureStoreChunkedAdapter, appKeyValueStorage } from '../platform/storage';

export interface AppEnvConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  dataMode: 'mock' | 'supabase';
  distribution: 'direct' | 'play';
  webUrl: string;
  supportWhatsApp: string;
  paymentInstructions: string;
  versionCheckUrl?: string;
}

export const APP_ENV: AppEnvConfig = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://demo.supabase.co',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'demo-anon-key',
  dataMode: (process.env.EXPO_PUBLIC_DATA_MODE as 'mock' | 'supabase') || 'mock',
  distribution: (process.env.EXPO_PUBLIC_DISTRIBUTION as 'direct' | 'play') || 'direct',
  webUrl: process.env.EXPO_PUBLIC_WEB_URL || 'https://thanaweya.community',
  supportWhatsApp: process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP || '201000000000',
  paymentInstructions:
    process.env.EXPO_PUBLIC_PAYMENT_INSTRUCTIONS ||
    'يرجى تحويل قيمة الاشتراك إلى محفظة فودافون كاش أو إنستاباي على الرقم: 01000000000 ثم إدخال رقم المحول وإرفاق إيصال التحويل.',
  versionCheckUrl: process.env.EXPO_PUBLIC_VERSION_CHECK_URL,
};

const ApiContext = createContext<StudentApi | null>(null);

export const ApiProvider: React.FC<{ children: React.ReactNode; apiOverride?: StudentApi }> = ({
  children,
  apiOverride,
}) => {
  const api = useMemo<StudentApi>(() => {
    if (apiOverride) return apiOverride;

    if (APP_ENV.dataMode === 'supabase' && APP_ENV.supabaseUrl && APP_ENV.supabaseAnonKey) {
      const client = createClient(APP_ENV.supabaseUrl, APP_ENV.supabaseAnonKey, {
        auth: {
          storage: SecureStoreChunkedAdapter as any,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      });
      return new SupabaseStudentApi(client);
    }

    // Default: Mock adapter
    return new MockStudentApi(appKeyValueStorage);
  }, [apiOverride]);

  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
};

export function useStudentApi(): StudentApi {
  const ctx = useContext(ApiContext);
  if (!ctx) {
    throw new Error('useStudentApi must be used within an ApiProvider');
  }
  return ctx;
}
