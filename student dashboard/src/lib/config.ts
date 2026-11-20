export type DataMode = 'mock' | 'supabase';

function readEnv(key: string, fallback: string): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const val = env?.[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
  } catch {
    return fallback;
  }
}

const rawMode = readEnv('VITE_DATA_MODE', 'mock');
const supabaseUrl = readEnv('VITE_SUPABASE_URL', '');
const supabaseAnonKey = readEnv('VITE_SUPABASE_ANON_KEY', '');

export const APP_CONFIG = {
  dataMode: (rawMode === 'supabase' && supabaseUrl && supabaseAnonKey ? 'supabase' : 'mock') as DataMode,
  supabaseUrl,
  supabaseAnonKey,
  androidAppUrl: readEnv(
    'VITE_ANDROID_APP_URL',
    'https://play.google.com/store/apps/details?id=eg.thanaweya.community'
  ),
  supportWhatsapp: readEnv('VITE_SUPPORT_WHATSAPP', '201000000000'),
  paymentInstructions: readEnv(
    'VITE_PAYMENT_INSTRUCTIONS',
    'حوّل قيمة اشتراك الترم على محفظة فودافون كاش / إنستاباي: 01000000000، ثم أدخل رقم الموبايل المحوّل منه وأرفق صورة الإيصال (اختياري).'
  ),
} as const;

export function getSupportWhatsappUrl(prefilledMessage?: string): string {
  const digits = APP_CONFIG.supportWhatsapp.replace(/[^0-9]/g, '') || '201000000000';
  const base = `https://wa.me/${digits}`;
  if (!prefilledMessage) return base;
  return `${base}?text=${encodeURIComponent(prefilledMessage)}`;
}

export function getContentMediaBaseHost(): string | null {
  if (!APP_CONFIG.supabaseUrl) return null;
  try {
    return new URL(APP_CONFIG.supabaseUrl).origin;
  } catch {
    return null;
  }
}
