import { z } from 'zod';

// ---------- Egyptian Phone Utilities ----------

export const EGYPT_PHONE_REGEX = /^01[0125][0-9]{8}$/;

export function normalizeDigits(input: string): string {
  if (!input) return '';
  const arabicIndicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const easternIndicDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  let result = '';
  for (const ch of input) {
    const arIdx = arabicIndicDigits.indexOf(ch);
    if (arIdx !== -1) {
      result += String(arIdx);
      continue;
    }
    const eastIdx = easternIndicDigits.indexOf(ch);
    if (eastIdx !== -1) {
      result += String(eastIdx);
      continue;
    }
    result += ch;
  }
  return result.replace(/[\s\-_]/g, '');
}

export function isValidEgyptPhone(phone: string): boolean {
  const norm = normalizeDigits(phone);
  return EGYPT_PHONE_REGEX.test(norm);
}

export function phoneToDerivedEmail(phone: string): string {
  const norm = normalizeDigits(phone);
  return `${norm}@students.local`;
}

// ---------- Domain Types ----------

export interface Governorate {
  id: string;
  name_ar: string;
  sort_order: number;
}

export interface Administration {
  id: string;
  governorate_id: string;
  name_ar: string;
  is_active: boolean;
}

export interface Stage {
  id: string;
  name_ar: string;
  sort_order: number;
}

export interface Track {
  id: string;
  stage_id: string;
  name_ar: string;
  sort_order: number;
  is_active: boolean;
}

export interface Term {
  id: string;
  name_ar: string;
  sort_order: number;
  access_ends_at: string | null;
}

export interface ReferenceData {
  governorates: Governorate[];
  administrations: Administration[];
  stages: Stage[];
  tracks: Track[];
  terms: Term[];
}

export interface Profile {
  id: string;
  phone: string;
  full_name: string;
  guardian_phone: string | null;
  governorate_id: string;
  administration_id: string | null;
  track_id: string;
  is_blocked: boolean;
  blocked_reason?: string | null;
  trial_started_at?: string;
  trial_ends_at: string;
  android_device_id?: string | null;
  created_at: string;
  updated_at?: string;
}

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled';

export interface Subscription {
  id: string;
  student_id: string;
  track_id: string;
  term_id: string;
  plan_id?: string;
  payment_request_id?: string | null;
  price_paid_egp?: number;
  starts_at: string;
  ends_at: string;
  status: SubscriptionStatus;
  note?: string | null;
  created_at: string;
}

export interface Course {
  id: string;
  name_ar: string;
  icon_key: string;
  sort_order: number;
  is_active: boolean;
}

export interface TrackCourse {
  track_id: string;
  course_id: string;
  sort_order: number;
  course: Course;
}

export type LessonStatus = 'draft' | 'published' | 'archived';

export interface Lesson {
  id: string;
  course_id: string;
  term_id: string;
  title: string;
  summary: string | null;
  sort_order: number;
  status: LessonStatus;
  published_at?: string | null;
  created_at?: string;
}

export type LessonItemType = 'article' | 'link' | 'quick_questions';
export type LinkKind = 'document' | 'video';

export interface LessonItem {
  id: string;
  lesson_id: string;
  item_type: LessonItemType;
  title: string;
  sort_order: number;
  body_html: string | null;
  body_json?: unknown | null;
  url: string | null;
  link_kind: LinkKind | null;
  android_only: boolean;
  created_at?: string;
}

export type ProgressStatus = 'opened' | 'completed';

export interface ItemProgress {
  student_id: string;
  item_id: string;
  status: ProgressStatus;
  completed_at: string | null;
  updated_at?: string;
}

export interface QuickQuestion {
  id: string;
  item_id: string;
  prompt: string;
  sort_order: number;
}

export interface QuickQuestionOption {
  id: string;
  question_id: string;
  text: string;
  sort_order: number;
}

export interface QuickAnswerRecord {
  student_id: string;
  question_id: string;
  option_id: string | null;
  is_correct: boolean;
  attempts: number;
  answered_at: string;
}

export interface AnswerQuickQuestionResult {
  is_correct: boolean;
  correct_option_id: string;
  explanation: string | null;
}

export interface Plan {
  id: string;
  track_id: string;
  term_id: string;
  price_egp: number;
  is_active: boolean;
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentRequest {
  id: string;
  student_id: string;
  track_id: string;
  term_id: string;
  plan_id: string;
  amount_egp: number;
  sender_phone: string;
  proof_path: string | null;
  status: PaymentStatus;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export type ExamPhase = 'upcoming' | 'open' | 'in_progress' | 'submitted' | 'missed';

export interface MyExamRow {
  exam_id: string;
  title: string;
  course_id: string;
  term_id: string;
  session_id: string;
  session_name: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  phase: ExamPhase;
  has_access: boolean;
  attempt_id: string | null;
  result_visible: boolean;
  server_now: string;
}

export type AttemptStatus = 'in_progress' | 'submitted' | 'auto_submitted';
export type QuestionType = 'mcq' | 'essay';

export interface AttemptPaperOption {
  id: string;
  text_html: string;
}

export interface AttemptPaperQuestion {
  id: string;
  position: number;
  type: QuestionType;
  prompt_html: string;
  points: number;
  options: AttemptPaperOption[];
  answer: {
    option_id: string | null;
    text: string | null;
  };
}

export interface AttemptPaper {
  attempt: {
    id: string;
    status: AttemptStatus;
    deadline_at: string;
    server_now: string;
    remaining_seconds: number;
  };
  questions: AttemptPaperQuestion[];
}

export interface AttemptHeartbeatResult {
  status: AttemptStatus;
  server_now: string;
  remaining_seconds: number;
}

export interface ExamResultRow {
  exam_id: string;
  exam_title: string;
  course_id: string;
  term_id: string;
  mcq_score: number;
  essay_score: number;
  total_score: number;
  max_score: number;
  submitted_at: string;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

export interface YearEndReport {
  id: string;
  student_id: string;
  academic_year: string;
  pdf_path: string;
  generated_at: string;
  details_deleted_at: string | null;
}

// ---------- Zod Validation Schemas ----------

export const egyptPhoneSchema = z
  .string()
  .transform((val) => normalizeDigits(val))
  .refine((val) => EGYPT_PHONE_REGEX.test(val), {
    message: 'رقم الموبايل يجب أن يكون مصريًا مكونًا من 11 رقمًا يبدأ بـ 010 أو 011 أو 012 أو 015',
  });

export const optionalEgyptPhoneSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => (val ? normalizeDigits(val) : null))
  .refine((val) => val === null || val === '' || EGYPT_PHONE_REGEX.test(val), {
    message: 'رقم موبايل ولي الأمر غير صحيح (11 رقمًا يبدأ بـ 010/011/012/015)',
  });

export const signupSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(3, 'الاسم الكامل يجب ألا يقل عن 3 أحرف')
      .max(100, 'الاسم الكامل يجب ألا يتجاوز 100 حرف'),
    phone: egyptPhoneSchema,
    password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'),
    confirm_password: z.string().min(1, 'يرجى تأكيد كلمة المرور'),
    governorate_id: z.string().min(1, 'يرجى اختيار المحافظة'),
    administration_id: z.string(),
    track_id: z.string().min(1, 'يرجى اختيار الشعبة الدراسية'),
    guardian_phone: optionalEgyptPhoneSchema,
    accept_terms: z.boolean().refine((v) => v === true, {
      message: 'يجب الموافقة على الشروط والأحكام للمتابعة',
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'كلمتا المرور غير متطابقتين',
    path: ['confirm_password'],
  });

export const loginSchema = z.object({
  phone: egyptPhoneSchema,
  password: z.string().min(1, 'يرجى إدخال كلمة المرور'),
});

export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(3, 'الاسم الكامل يجب ألا يقل عن 3 أحرف')
    .max(100, 'الاسم الكامل يجب ألا يتجاوز 100 حرف'),
  guardian_phone: optionalEgyptPhoneSchema,
});

export const paymentRequestSchema = z.object({
  term_id: z.string().min(1, 'يرجى اختيار الترم'),
  sender_phone: egyptPhoneSchema,
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

// ---------- StudentApi Interface ----------

export interface AuthSessionUser {
  id: string;
  email: string;
}

export interface StudentSessionContext {
  user: AuthSessionUser | null;
  profile: Profile | null;
  isStaffAccount: boolean;
}

export interface PaginatedNotifications {
  items: NotificationRow[];
  total: number;
  unreadCount: number;
}

export interface UploadableProof {
  uri: string;
  name: string;
  type: string;
  sizeBytes?: number;
}

export interface StudentApi {
  // Auth & Session
  getSessionContext(): Promise<StudentSessionContext>;
  signUp(input: Omit<SignupInput, 'confirm_password' | 'accept_terms'> & { device_id: string }): Promise<Profile>;
  signIn(phone: string, password: string, device_id: string): Promise<Profile>;
  signOut(): Promise<void>;
  registerSession(device_id: string, platform?: 'android' | 'web'): Promise<void>;
  isSessionCurrent(): Promise<boolean>;
  onAuthStateChange(callback: (signedIn: boolean) => void): () => void;

  // Reference & Subscriptions
  getReferenceData(): Promise<ReferenceData>;
  getMySubscriptions(): Promise<Subscription[]>;

  // Profile
  updateProfile(input: { full_name: string; guardian_phone: string | null }): Promise<Profile>;

  // Courses & Learning
  getTrackCourses(trackId: string): Promise<TrackCourse[]>;
  getAllCoursesMap(): Promise<Record<string, Course>>;
  getItemProgress(): Promise<ItemProgress[]>;
  getLessonsForCourseTerm(courseId: string, termId: string): Promise<Lesson[]>;
  getLessonDetails(lessonId: string): Promise<{
    lesson: Lesson | null;
    items: LessonItem[];
  }>;
  getLessonItemsCountByCourseTerm(trackId: string): Promise<
    Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }>
  >;
  markItemProgress(itemId: string, status: ProgressStatus): Promise<void>;

  // Quick Questions
  getQuickQuestions(itemId: string): Promise<{
    questions: QuickQuestion[];
    optionsByQuestion: Record<string, QuickQuestionOption[]>;
    previousAnswers: Record<string, QuickAnswerRecord>;
  }>;
  answerQuickQuestion(questionId: string, optionId: string): Promise<AnswerQuickQuestionResult>;

  // Plans & Payments
  getPlansForTrack(trackId: string): Promise<Plan[]>;
  getPaymentRequests(): Promise<PaymentRequest[]>;
  uploadPaymentProof(proof: UploadableProof): Promise<string>;
  deletePaymentProof(proofPath: string): Promise<void>;
  getPaymentProofSignedUrl(proofPath: string): Promise<string | null>;
  createPaymentRequest(input: {
    term_id: string;
    sender_phone: string;
    proof_path: string | null;
  }): Promise<PaymentRequest>;

  // Exams & Results
  getMyExams(): Promise<MyExamRow[]>;
  startAttempt(examId: string): Promise<string>;
  getAttemptPaper(attemptId: string): Promise<AttemptPaper>;
  saveAnswer(input: {
    attempt_id: string;
    question_id: string;
    option_id: string | null;
    text: string | null;
  }): Promise<void>;
  attemptHeartbeat(attemptId: string): Promise<AttemptHeartbeatResult>;
  submitAttempt(attemptId: string): Promise<'submitted' | 'auto_submitted'>;
  getMyResults(): Promise<ExamResultRow[]>;

  // Notifications & Year-End Report
  getNotifications(page: number, pageSize?: number): Promise<PaginatedNotifications>;
  getUnreadNotificationsCount(): Promise<number>;
  markNotificationRead(notificationId: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getYearEndReports(): Promise<YearEndReport[]>;
  getReportUrl(pdfPath: string): Promise<string>;
}
