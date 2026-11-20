export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'NOT_ALLOWED'
  | 'NOT_A_STUDENT'
  | 'ACCOUNT_BLOCKED'
  | 'SESSION_REPLACED'
  | 'DEVICE_ID_REQUIRED'
  | 'INVALID_PLATFORM'
  | 'INVALID_STUDENT_PHONE'
  | 'NO_ACTIVE_SUBSCRIPTION'
  | 'EXAM_NOT_AVAILABLE'
  | 'NOT_IN_AUDIENCE'
  | 'NOT_STARTED'
  | 'ENTRY_CLOSED'
  | 'ALREADY_SUBMITTED'
  | 'ATTEMPT_CLOSED'
  | 'ATTEMPT_NOT_FOUND'
  | 'TIME_UP'
  | 'QUESTION_NOT_FOUND'
  | 'OPTION_NOT_FOUND'
  | 'INVALID_ANSWER'
  | 'COULD_NOT_CREATE_ATTEMPT'
  | 'PENDING_REQUEST_EXISTS'
  | 'ALREADY_SUBSCRIBED'
  | 'NO_PLAN_FOR_TRACK_TERM'
  | 'INVALID_PROOF_PATH'
  | 'FILE_TOO_LARGE'
  | 'FILE_TYPE_NOT_ALLOWED'
  | 'NETWORK_OFFLINE'
  | 'VIDEO_UNAVAILABLE'
  | 'PUSH_PERMISSION_DENIED'
  | 'INVALID_CREDENTIALS'
  | 'USER_ALREADY_REGISTERED'
  | 'WEAK_PASSWORD'
  | 'RATE_LIMITED'
  | 'DUPLICATE'
  | 'SCHEMA_MISMATCH'
  | 'TRIGGER_SIGNUP_ERROR'
  | 'NOT_WIRED'
  | 'UNKNOWN';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly rawCode?: string;

  constructor(code: AppErrorCode, message?: string, rawCode?: string) {
    super(message ?? getErrorMessage(code));
    this.name = 'AppError';
    this.code = code;
    this.rawCode = rawCode;
  }
}

export const ERROR_MESSAGES: Record<AppErrorCode, string> = {
  UNAUTHENTICATED: 'انتهت جلستك، يرجى تسجيل الدخول مرة أخرى.',
  NOT_ALLOWED: 'غير مسموح لك بتنفيذ هذا الإجراء.',
  NOT_A_STUDENT: 'هذا الحساب غير مخصص للطلاب.',
  ACCOUNT_BLOCKED: 'تم إيقاف حسابك. يرجى التواصل مع الدعم الفني.',
  SESSION_REPLACED: 'تم تسجيل الدخول من جهاز آخر، وتم إنهاء هذه الجلسة.',
  DEVICE_ID_REQUIRED: 'تعذر التحقق من معرف الجهاز. أعد تشغيل التطبيق.',
  INVALID_PLATFORM: 'منصة الدخول غير صالحة.',
  INVALID_STUDENT_PHONE: 'رقم الموبايل يجب أن يكون رقمًا مصريًا صحيحًا يبدأ بـ 010 أو 011 أو 012 أو 015.',
  NO_ACTIVE_SUBSCRIPTION: 'الاشتراك بالترم كاملًا يفتح كل مواد مسارك والامتحانات.',
  EXAM_NOT_AVAILABLE: 'الامتحان غير متاح حاليًا.',
  NOT_IN_AUDIENCE: 'هذا الامتحان غير مخصص لمجموعتك أو محافظتك.',
  NOT_STARTED: 'لم يبدأ وقت هذا الامتحان بعد.',
  ENTRY_CLOSED: 'انتهت نافذة الدخول المسموحة لهذا الامتحان.',
  ALREADY_SUBMITTED: 'لقد قمت بتسليم هذا الامتحان بالفعل.',
  ATTEMPT_CLOSED: 'تم إغلاق ورقة الامتحان ولا يمكن تعديلها بعد التسليم.',
  ATTEMPT_NOT_FOUND: 'محاولة الامتحان غير موجودة.',
  TIME_UP: 'انتهى وقت الامتحان وتم إغلاق المحاولة.',
  QUESTION_NOT_FOUND: 'السؤال المطلوب غير موجود في هذه الورقة.',
  OPTION_NOT_FOUND: 'الاختيار المحدد غير تابع لهذا السؤال.',
  INVALID_ANSWER: 'صيغة الإجابة غير متوافقة مع نوع السؤال.',
  COULD_NOT_CREATE_ATTEMPT: 'تعذر بدء محاولة الامتحان حاليًا، يرجى المحاولة مرة أخرى.',
  PENDING_REQUEST_EXISTS: 'يوجد طلب اشتراك قيد المراجعة لهذا الترم بالفعل.',
  ALREADY_SUBSCRIBED: 'أنت مشترك بالفعل في هذا الترم.',
  NO_PLAN_FOR_TRACK_TERM: 'لا توجد خطة اشتراك متاحة لشعبتك في هذا الترم بعد.',
  INVALID_PROOF_PATH: 'مسار صورة الإيصال غير صالح.',
  FILE_TOO_LARGE: 'حجم الصورة يتجاوز الحد المسموح (5 ميجابايت).',
  FILE_TYPE_NOT_ALLOWED: 'نوع الملف غير مدعوم. يُسمح فقط بصور JPEG أو PNG أو WebP.',
  NETWORK_OFFLINE: 'لا يوجد اتصال بالإنترنت حاليًا.',
  VIDEO_UNAVAILABLE: 'تعذر تشغيل الفيديو داخل التطبيق.',
  PUSH_PERMISSION_DENIED: 'تم رفض إذن الإشعارات من إعدادات النظام.',
  INVALID_CREDENTIALS: 'بيانات الدخول غير صحيحة.',
  USER_ALREADY_REGISTERED: 'رقم الموبايل مسجّل بالفعل.',
  WEAK_PASSWORD: 'كلمة المرور ضعيفة، يجب أن تكون 8 أحرف على الأقل.',
  RATE_LIMITED: 'محاولات كثيرة، يرجى الانتظار قليلًا ثم المحاولة مجددًا.',
  DUPLICATE: 'هذه البيانات مسجلة مسبقًا.',
  SCHEMA_MISMATCH: 'خطأ في اتصال البيانات.',
  TRIGGER_SIGNUP_ERROR: 'تعذر إنشاء الحساب، راجع البيانات.',
  NOT_WIRED: 'تحميل التقرير غير متاح حاليًا.',
  UNKNOWN: 'حدث خطأ غير متوقع.',
};

export function getErrorMessage(code: AppErrorCode): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN;
}

interface RawErrorShape {
  code?: string;
  message?: string;
  error_description?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const raw = (err ?? {}) as RawErrorShape;
  const msg = (raw.message ?? raw.error_description ?? '').toLowerCase();
  const rawCode = raw.code ? String(raw.code).trim() : '';

  // Direct code matching
  if (rawCode in ERROR_MESSAGES) {
    return new AppError(rawCode as AppErrorCode, undefined, rawCode);
  }

  // Supabase Auth errors
  if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
    return new AppError('INVALID_CREDENTIALS', undefined, rawCode);
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return new AppError('USER_ALREADY_REGISTERED', undefined, rawCode);
  }
  if (msg.includes('password should be at least')) {
    return new AppError('WEAK_PASSWORD', undefined, rawCode);
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return new AppError('RATE_LIMITED', undefined, rawCode);
  }
  if (msg.includes('database error saving new user')) {
    return new AppError('TRIGGER_SIGNUP_ERROR', undefined, rawCode);
  }

  // Postgres RLS and constraints
  if (rawCode === '42501' || msg.includes('row-level security policy') || msg.includes('permission denied')) {
    return new AppError('NOT_ALLOWED', undefined, rawCode);
  }
  if (rawCode === '23505' || msg.includes('duplicate key') || msg.includes('unique constraint')) {
    return new AppError('DUPLICATE', undefined, rawCode);
  }
  if (rawCode === '42703' || rawCode === '42P01') {
    return new AppError('SCHEMA_MISMATCH', `خطأ في اتصال البيانات (${rawCode})`, rawCode);
  }

  // Network offline
  if (msg.includes('network') || msg.includes('failed to fetch') || msg.includes('connection refused')) {
    return new AppError('NETWORK_OFFLINE', undefined, rawCode);
  }

  return new AppError('UNKNOWN', `${ERROR_MESSAGES.UNKNOWN} (كود: ${rawCode || 'ERR'})`, rawCode);
}
