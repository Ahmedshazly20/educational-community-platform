const DEVICE_ID_KEY = 'thanaweya_device_id';

let memoryDeviceId: string | null = null;

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getDeviceId(): string {
  if (memoryDeviceId) {
    return memoryDeviceId;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEVICE_ID_KEY);
      if (existing && existing.length >= 8) {
        memoryDeviceId = existing;
        return existing;
      }
      const created = generateUuid();
      window.localStorage.setItem(DEVICE_ID_KEY, created);
      memoryDeviceId = created;
      return created;
    }
  } catch {
    // Storage disabled or blocked; fall back to in-memory UUID
  }
  memoryDeviceId = generateUuid();
  return memoryDeviceId;
}

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeDigits(input: string): string {
  return input
    .trim()
    .replace(/[٠-٩۰-۹]/g, (d) => ARABIC_INDIC_MAP[d] ?? d)
    .replace(/[\s\-()]/g, '');
}

export const EGYPT_PHONE_REGEX = /^01[0125][0-9]{8}$/;

export function isValidEgyptPhone(input: string): boolean {
  return EGYPT_PHONE_REGEX.test(normalizeDigits(input));
}

export function phoneToDerivedEmail(phone: string): string {
  return `${normalizeDigits(phone)}@students.local`;
}

export function sanitizeNextPath(rawNext: string | null | undefined, fallback = '/app'): string {
  if (!rawNext || typeof rawNext !== 'string') return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) return fallback;
  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return fallback;
    if (!parsed.pathname.startsWith('/app')) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function validateProofFile(file: File): { ok: true } | { ok: false; code: 'FILE_TYPE_NOT_ALLOWED' | 'FILE_TOO_LARGE' } {
  const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    return { ok: false, code: 'FILE_TYPE_NOT_ALLOWED' };
  }
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { ok: false, code: 'FILE_TOO_LARGE' };
  }
  return { ok: true };
}
