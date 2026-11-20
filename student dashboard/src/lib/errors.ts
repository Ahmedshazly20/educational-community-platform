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

const ERROR_MESSAGES: Record<AppErrorCode, string> = {
  UNAUTHENTICATED: 'انتهت جلستك، يرجى تسجيل الدخول مرة أخرى.',
  NOT_ALLOWED: 'غير مسموح لك بتنفيذ هذا الإجراء.',
  NOT_A_STUDENT: 'هذا الحساب غير مخصص للطلاب.',
  ACCOUNT_BLOCKED: 'تم إيقاف حسابك. يرجى التواصل مع الدعم الفني.',
  SESSION_REPLACED: 'تم تسجيل الدخول من جهاز آخر، وتم إنهاء هذه الجلسة.',
  DEVICE_ID_REQUIRED: 'تعذر التحقق من معرف الجهاز. أعد تحميل الصفحة.',
  INVALID_PLATFORM: 'منصة الدخول غير صالحة.',
  INVALID_STUDENT_PHONE: 'رقم الموبايل يجب أن يكون رقمًا مصريًا صحيحًا يبدأ بـ 010 أو 011 أو 012 أو 015.',
  NO_ACTIVE_SUBSCRIPTION: 'يجب الاشتراك في هذا الترم لفتح المحتوى والامتحانات.',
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

const KNOWN_CODES = new Set<string>(Object.keys(ERROR_MESSAGES));

export function getErrorMessage(code: AppErrorCode): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES.UNKNOWN;
}

interface RawErrorShape {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new AppError('NETWORK_OFFLINE', ERROR_MESSAGES.NETWORK_OFFLINE, 'NETWORK_OFFLINE');
  }

  const shape: RawErrorShape =
    typeof err === 'object' && err !== null ? (err as RawErrorShape) : { message: String(err) };
  const msg = (shape.message ?? '').trim();
  const codeStr = (shape.code ?? '').trim();

  // Direct domain code in message or code
  for (const candidate of [codeStr, msg]) {
    if (KNOWN_CODES.has(candidate)) {
      const appCode = candidate as AppErrorCode;
      return new AppError(appCode, ERROR_MESSAGES[appCode], candidate);
    }
    const tokenMatch = candidate.match(/\b([A-Z][A-Z0-9_]{3,})\b/);
    if (tokenMatch && KNOWN_CODES.has(tokenMatch[1])) {
      const appCode = tokenMatch[1] as AppErrorCode;
      return new AppError(appCode, ERROR_MESSAGES[appCode], tokenMatch[1]);
    }
  }

  // PostgREST / Postgres error codes
  if (codeStr === '42501') {
    return new AppError('NOT_ALLOWED', ERROR_MESSAGES.NOT_ALLOWED, '42501');
  }
  if (codeStr === '23505') {
    return new AppError('DUPLICATE', ERROR_MESSAGES.DUPLICATE, '23505');
  }
  if (codeStr === '42703' || codeStr === '42P01') {
    return new AppError('SCHEMA_MISMATCH', `${ERROR_MESSAGES.SCHEMA_MISMATCH} (${codeStr})`, codeStr);
  }
  if (codeStr === 'PGRST301' || shape.status === 401) {
    return new AppError('UNAUTHENTICATED', ERROR_MESSAGES.UNAUTHENTICATED, codeStr || '401');
  }

  // Auth errors
  const lowerMsg = msg.toLowerCase();
  if (lowerMsg.includes('invalid login credentials') || lowerMsg.includes('invalid_credentials')) {
    return new AppError('INVALID_CREDENTIALS', ERROR_MESSAGES.INVALID_CREDENTIALS, 'INVALID_CREDENTIALS');
  }
  if (lowerMsg.includes('user already registered') || lowerMsg.includes('already exists')) {
    return new AppError('USER_ALREADY_REGISTERED', ERROR_MESSAGES.USER_ALREADY_REGISTERED, 'USER_ALREADY_REGISTERED');
  }
  if (lowerMsg.includes('database error saving new user')) {
    return new AppError('TRIGGER_SIGNUP_ERROR', ERROR_MESSAGES.TRIGGER_SIGNUP_ERROR, 'TRIGGER_SIGNUP_ERROR');
  }
  if (lowerMsg.includes('password') && (lowerMsg.includes('weak') || lowerMsg.includes('at least'))) {
    return new AppError('WEAK_PASSWORD', ERROR_MESSAGES.WEAK_PASSWORD, 'WEAK_PASSWORD');
  }
  if (shape.status === 429 || lowerMsg.includes('rate limit') || lowerMsg.includes('too many requests')) {
    return new AppError('RATE_LIMITED', ERROR_MESSAGES.RATE_LIMITED, '429');
  }
  if (lowerMsg.includes('failed to fetch') || lowerMsg.includes('networkerror') || lowerMsg.includes('network request failed')) {
    return new AppError('NETWORK_OFFLINE', ERROR_MESSAGES.NETWORK_OFFLINE, 'NETWORK_OFFLINE');
  }

  const displayRawCode = codeStr || (shape.status ? String(shape.status) : 'ERR_UNKNOWN');
  return new AppError('UNKNOWN', ERROR_MESSAGES.UNKNOWN, displayRawCode);
}
