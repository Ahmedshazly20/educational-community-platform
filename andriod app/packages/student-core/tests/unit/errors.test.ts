import { AppError, getErrorMessage, normalizeError } from '../../src/lib/errors';

describe('Error Handling & Arabic Localization (§17)', () => {
  it('returns appropriate Arabic messages for all core error codes', () => {
    expect(getErrorMessage('UNAUTHENTICATED')).toBe('انتهت جلستك، يرجى تسجيل الدخول مرة أخرى.');
    expect(getErrorMessage('NOT_ALLOWED')).toBe('غير مسموح لك بتنفيذ هذا الإجراء.');
    expect(getErrorMessage('ACCOUNT_BLOCKED')).toBe('تم إيقاف حسابك. يرجى التواصل مع الدعم الفني.');
    expect(getErrorMessage('SESSION_REPLACED')).toBe('تم تسجيل الدخول من جهاز آخر، وتم إنهاء هذه الجلسة.');
    expect(getErrorMessage('NO_ACTIVE_SUBSCRIPTION')).toBe('الاشتراك بالترم كاملًا يفتح كل مواد مسارك والامتحانات.');
    expect(getErrorMessage('TIME_UP')).toBe('انتهى وقت الامتحان وتم إغلاق المحاولة.');
    expect(getErrorMessage('ALREADY_SUBMITTED')).toBe('لقد قمت بتسليم هذا الامتحان بالفعل.');
    expect(getErrorMessage('VIDEO_UNAVAILABLE')).toBe('تعذر تشغيل الفيديو داخل التطبيق.');
    expect(getErrorMessage('PUSH_PERMISSION_DENIED')).toBe('تم رفض إذن الإشعارات من إعدادات النظام.');
  });

  it('normalizes Supabase Auth invalid credentials', () => {
    const err = normalizeError({ message: 'Invalid login credentials' });
    expect(err.code).toBe('INVALID_CREDENTIALS');
  });

  it('normalizes duplicate user registration', () => {
    const err = normalizeError({ message: 'User already registered' });
    expect(err.code).toBe('USER_ALREADY_REGISTERED');
  });

  it('normalizes trigger-based profile creation errors', () => {
    const err = normalizeError({ message: 'Database error saving new user' });
    expect(err.code).toBe('TRIGGER_SIGNUP_ERROR');
    expect(err.message).toBe('تعذر إنشاء الحساب، راجع البيانات.');
  });

  it('maps PostgREST RLS denial (42501) to NOT_ALLOWED', () => {
    const err = normalizeError({ code: '42501', message: 'permission denied for table' });
    expect(err.code).toBe('NOT_ALLOWED');
  });

  it('maps PostgREST duplicate key (23505) to DUPLICATE', () => {
    const err = normalizeError({ code: '23505', message: 'duplicate key value violates unique constraint' });
    expect(err.code).toBe('DUPLICATE');
  });

  it('maps PostgREST schema mismatch (42703/42P01) to SCHEMA_MISMATCH with code', () => {
    const err = normalizeError({ code: '42703', message: 'column does not exist' });
    expect(err.code).toBe('SCHEMA_MISMATCH');
    expect(err.message).toContain('خطأ في اتصال البيانات (42703)');
  });
});
