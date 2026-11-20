import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AnswerQuickQuestionResult,
  AttemptHeartbeatResult,
  AttemptPaper,
  Course,
  ExamResultRow,
  ItemProgress,
  Lesson,
  LessonItem,
  MyExamRow,
  NotificationRow,
  PaginatedNotifications,
  PaymentRequest,
  Plan,
  Profile,
  ProgressStatus,
  QuickAnswerRecord,
  QuickQuestion,
  QuickQuestionOption,
  ReferenceData,
  SignupInput,
  StudentApi,
  StudentSessionContext,
  Subscription,
  TrackCourse,
  YearEndReport,
} from '../client';
import { APP_CONFIG } from '../../lib/config';
import { phoneToDerivedEmail, validateProofFile } from '../../lib/device';
import { AppError, normalizeError } from '../../lib/errors';

const PROFILE_COLUMNS =
  'id,phone,full_name,governorate_id,administration_id,track_id,guardian_phone,trial_ends_at,is_blocked,created_at';
const SUBSCRIPTION_COLUMNS = 'id,student_id,track_id,term_id,status,starts_at,ends_at,created_at';
const LESSON_COLUMNS = 'id,course_id,term_id,title,summary,sort_order,status';
const LESSON_ITEM_COLUMNS =
  'id,lesson_id,item_type,title,sort_order,body_html,link_url,link_kind,android_only';
const ITEM_PROGRESS_COLUMNS = 'id,student_id,item_id,status,opened_at,completed_at';
const QUICK_QUESTION_COLUMNS = 'id,item_id,prompt,sort_order';
const QUICK_OPTION_COLUMNS = 'id,question_id,text,sort_order';
const QUICK_ANSWER_COLUMNS =
  'id,student_id,question_id,selected_option_id,is_correct,attempts_count,first_attempt_correct,answered_at';
const PAYMENT_REQUEST_COLUMNS =
  'id,student_id,track_id,term_id,plan_id,amount_egp,sender_phone,proof_path,status,reject_reason,created_at,reviewed_at';
const NOTIFICATION_COLUMNS = 'id,student_id,kind,title,body,data,read_at,created_at';
const YEAR_END_REPORT_COLUMNS =
  'id,student_id,academic_year,pdf_path,generated_at,details_deleted_at';

export class SupabaseStudentApi implements StudentApi {
  private readonly client: SupabaseClient;

  constructor(url: string = APP_CONFIG.supabaseUrl, anonKey: string = APP_CONFIG.supabaseAnonKey) {
    this.client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }

  private async requireUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) {
      throw new AppError('UNAUTHENTICATED');
    }
    return data.user.id;
  }

  async getSessionContext(): Promise<StudentSessionContext> {
    const { data: sessionData, error: sessionError } = await this.client.auth.getSession();
    if (sessionError) {
      throw normalizeError(sessionError);
    }
    const user = sessionData.session?.user;
    if (!user) {
      return { user: null, profile: null, isStaffAccount: false };
    }

    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      throw normalizeError(profileError);
    }

    if (!profile) {
      return {
        user: { id: user.id, email: user.email ?? '' },
        profile: null,
        isStaffAccount: true,
      };
    }

    return {
      user: { id: user.id, email: user.email ?? '' },
      profile: profile as Profile,
      isStaffAccount: false,
    };
  }

  async signUp(
    input: Omit<SignupInput, 'confirm_password' | 'accept_terms'> & { device_id: string }
  ): Promise<Profile> {
    const email = phoneToDerivedEmail(input.phone);
    const { data, error } = await this.client.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name,
          governorate_id: input.governorate_id,
          administration_id: input.administration_id || null,
          track_id: input.track_id,
          guardian_phone: input.guardian_phone || null,
          device_id: input.device_id,
        },
      },
    });

    if (error) {
      throw normalizeError(error);
    }
    if (!data.user) {
      throw new AppError('TRIGGER_SIGNUP_ERROR');
    }

    await this.registerSession(input.device_id);

    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      throw normalizeError(profileError ?? new AppError('TRIGGER_SIGNUP_ERROR'));
    }

    return profile as Profile;
  }

  async signIn(phone: string, password: string, device_id: string): Promise<Profile> {
    const email = phoneToDerivedEmail(phone);
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw normalizeError(error ?? new AppError('INVALID_CREDENTIALS'));
    }

    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', data.user.id)
      .maybeSingle();

    if (profileError) {
      throw normalizeError(profileError);
    }
    if (!profile) {
      await this.client.auth.signOut();
      throw new AppError('NOT_A_STUDENT');
    }

    await this.registerSession(device_id);
    return profile as Profile;
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) {
      throw normalizeError(error);
    }
  }

  async registerSession(device_id: string): Promise<void> {
    const { error } = await this.client.rpc('register_session', {
      p_device_id: device_id,
      p_platform: 'web',
    });
    if (error) {
      throw normalizeError(error);
    }
  }

  async isSessionCurrent(): Promise<boolean> {
    const { data, error } = await this.client.rpc('session_is_current');
    if (error) {
      const normalized = normalizeError(error);
      if (normalized.code === 'SESSION_REPLACED') return false;
      throw normalized;
    }
    return Boolean(data);
  }

  onAuthStateChange(callback: (signedIn: boolean) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        callback(false);
      } else if (event === 'SIGNED_IN') {
        callback(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }

  async getReferenceData(): Promise<ReferenceData> {
    const [govRes, adminRes, stageRes, trackRes, termRes] = await Promise.all([
      this.client.from('governorates').select('id,name_ar,is_active').eq('is_active', true),
      this.client.from('administrations').select('id,governorate_id,name_ar,is_active').eq('is_active', true),
      this.client
        .from('stages')
        .select('id,name_ar,sort_order,is_active')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      this.client
        .from('tracks')
        .select('id,stage_id,name_ar,sort_order,is_active')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      this.client
        .from('terms')
        .select('id,name_ar,sort_order,access_ends_at,is_active')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
    ]);

    for (const res of [govRes, adminRes, stageRes, trackRes, termRes]) {
      if (res.error) throw normalizeError(res.error);
    }

    return {
      governorates: (govRes.data ?? []) as ReferenceData['governorates'],
      administrations: (adminRes.data ?? []) as ReferenceData['administrations'],
      stages: (stageRes.data ?? []) as ReferenceData['stages'],
      tracks: (trackRes.data ?? []) as ReferenceData['tracks'],
      terms: (termRes.data ?? []) as ReferenceData['terms'],
    };
  }

  async getMySubscriptions(): Promise<Subscription[]> {
    const uid = await this.requireUserId();
    const { data, error } = await this.client
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .eq('student_id', uid)
      .order('created_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as Subscription[];
  }

  async updateProfile(input: { full_name: string; guardian_phone: string | null }): Promise<Profile> {
    const uid = await this.requireUserId();
    const { data, error } = await this.client
      .from('profiles')
      .update({
        full_name: input.full_name,
        guardian_phone: input.guardian_phone,
      })
      .eq('id', uid)
      .select(PROFILE_COLUMNS)
      .single();

    if (error) throw normalizeError(error);
    return data as Profile;
  }

  async getTrackCourses(trackId: string): Promise<TrackCourse[]> {
    const { data: tcRows, error: tcError } = await this.client
      .from('track_courses')
      .select('id,track_id,course_id,sort_order')
      .eq('track_id', trackId)
      .order('sort_order', { ascending: true });

    if (tcError) throw normalizeError(tcError);
    const rows = (tcRows ?? []) as Array<{ id: string; track_id: string; course_id: string; sort_order: number }>;
    if (rows.length === 0) return [];

    const courseIds = rows.map((r) => r.course_id);
    const { data: coursesData, error: coursesError } = await this.client
      .from('courses')
      .select('id,name_ar,icon_key,is_active')
      .in('id', courseIds)
      .eq('is_active', true);

    if (coursesError) throw normalizeError(coursesError);
    const courseMap = new Map<string, Course>();
    for (const c of (coursesData ?? []) as Course[]) {
      courseMap.set(c.id, c);
    }

    const result: TrackCourse[] = [];
    for (const r of rows) {
      const course = courseMap.get(r.course_id);
      if (course) {
        result.push({ ...r, course });
      }
    }
    return result;
  }

  async getAllCoursesMap(): Promise<Record<string, Course>> {
    const { data, error } = await this.client.from('courses').select('id,name_ar,icon_key,is_active');
    if (error) throw normalizeError(error);
    const map: Record<string, Course> = {};
    for (const c of (data ?? []) as Course[]) {
      map[c.id] = c;
    }
    return map;
  }

  async getItemProgress(): Promise<ItemProgress[]> {
    const uid = await this.requireUserId();
    const { data, error } = await this.client
      .from('item_progress')
      .select(ITEM_PROGRESS_COLUMNS)
      .eq('student_id', uid)
      .order('opened_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as ItemProgress[];
  }

  async getLessonsForCourseTerm(courseId: string, termId: string): Promise<Lesson[]> {
    const { data, error } = await this.client
      .from('lessons')
      .select(LESSON_COLUMNS)
      .eq('course_id', courseId)
      .eq('term_id', termId)
      .order('sort_order', { ascending: true });

    if (error) throw normalizeError(error);
    return (data ?? []) as Lesson[];
  }

  async getLessonDetails(lessonId: string): Promise<{ lesson: Lesson | null; items: LessonItem[] }> {
    const { data: lesson, error: lessonError } = await this.client
      .from('lessons')
      .select(LESSON_COLUMNS)
      .eq('id', lessonId)
      .maybeSingle();

    if (lessonError) throw normalizeError(lessonError);
    if (!lesson) {
      return { lesson: null, items: [] };
    }

    const { data: items, error: itemsError } = await this.client
      .from('lesson_items')
      .select(LESSON_ITEM_COLUMNS)
      .eq('lesson_id', lessonId)
      .order('sort_order', { ascending: true });

    if (itemsError) throw normalizeError(itemsError);
    return {
      lesson: lesson as Lesson,
      items: (items ?? []) as LessonItem[],
    };
  }

  async getLessonItemsCountByCourseTerm(trackId: string): Promise<
    Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }>
  > {
    const trackCourses = await this.getTrackCourses(trackId);
    const courseIds = trackCourses.map((tc) => tc.course_id);
    if (courseIds.length === 0) return [];

    const [lessonsRes, progressList] = await Promise.all([
      this.client.from('lessons').select('id,course_id,term_id').in('course_id', courseIds),
      this.getItemProgress(),
    ]);

    if (lessonsRes.error) throw normalizeError(lessonsRes.error);
    const lessons = (lessonsRes.data ?? []) as Array<{ id: string; course_id: string; term_id: string }>;
    if (lessons.length === 0) return [];

    const lessonIds = lessons.map((l) => l.id);
    const { data: itemsData, error: itemsError } = await this.client
      .from('lesson_items')
      .select('id,lesson_id')
      .in('lesson_id', lessonIds);

    if (itemsError) throw normalizeError(itemsError);

    const completedSet = new Set(
      progressList.filter((p) => p.status === 'completed').map((p) => p.item_id)
    );
    const lessonMap = new Map(lessons.map((l) => [l.id, l]));
    const buckets = new Map<string, { course_id: string; term_id: string; total_items: number; completed_items: number }>();

    for (const item of (itemsData ?? []) as Array<{ id: string; lesson_id: string }>) {
      const lesson = lessonMap.get(item.lesson_id);
      if (!lesson) continue;
      const key = `${lesson.course_id}::${lesson.term_id}`;
      const existing = buckets.get(key) ?? {
        course_id: lesson.course_id,
        term_id: lesson.term_id,
        total_items: 0,
        completed_items: 0,
      };
      existing.total_items += 1;
      if (completedSet.has(item.id)) {
        existing.completed_items += 1;
      }
      buckets.set(key, existing);
    }

    return Array.from(buckets.values());
  }

  async markItemProgress(itemId: string, status: ProgressStatus): Promise<void> {
    const { error } = await this.client.rpc('mark_item_progress', {
      p_item_id: itemId,
      p_status: status,
    });
    if (error) throw normalizeError(error);
  }

  async getQuickQuestions(itemId: string): Promise<{
    questions: QuickQuestion[];
    optionsByQuestion: Record<string, QuickQuestionOption[]>;
    previousAnswers: Record<string, QuickAnswerRecord>;
  }> {
    const uid = await this.requireUserId();
    const { data: questionsData, error: qError } = await this.client
      .from('quick_questions')
      .select(QUICK_QUESTION_COLUMNS)
      .eq('item_id', itemId)
      .order('sort_order', { ascending: true });

    if (qError) throw normalizeError(qError);
    const questions = (questionsData ?? []) as QuickQuestion[];
    if (questions.length === 0) {
      return { questions: [], optionsByQuestion: {}, previousAnswers: {} };
    }

    const questionIds = questions.map((q) => q.id);
    const [optionsRes, answersRes] = await Promise.all([
      this.client
        .from('v_quick_question_options')
        .select(QUICK_OPTION_COLUMNS)
        .in('question_id', questionIds)
        .order('sort_order', { ascending: true }),
      this.client
        .from('quick_answers')
        .select(QUICK_ANSWER_COLUMNS)
        .eq('student_id', uid)
        .in('question_id', questionIds),
    ]);

    if (optionsRes.error) throw normalizeError(optionsRes.error);
    if (answersRes.error) throw normalizeError(answersRes.error);

    const optionsByQuestion: Record<string, QuickQuestionOption[]> = {};
    for (const opt of (optionsRes.data ?? []) as QuickQuestionOption[]) {
      if (!optionsByQuestion[opt.question_id]) {
        optionsByQuestion[opt.question_id] = [];
      }
      optionsByQuestion[opt.question_id].push(opt);
    }

    const previousAnswers: Record<string, QuickAnswerRecord> = {};
    for (const ans of (answersRes.data ?? []) as QuickAnswerRecord[]) {
      previousAnswers[ans.question_id] = ans;
    }

    return { questions, optionsByQuestion, previousAnswers };
  }

  async answerQuickQuestion(questionId: string, optionId: string): Promise<AnswerQuickQuestionResult> {
    const { data, error } = await this.client.rpc('answer_quick_question', {
      p_question_id: questionId,
      p_option_id: optionId,
    });
    if (error) throw normalizeError(error);
    return data as AnswerQuickQuestionResult;
  }

  async getPlansForTrack(trackId: string): Promise<Plan[]> {
    const { data, error } = await this.client
      .from('plans')
      .select('id,track_id,term_id,price_egp,is_active')
      .eq('track_id', trackId)
      .eq('is_active', true);

    if (error) throw normalizeError(error);
    return (data ?? []) as Plan[];
  }

  async getPaymentRequests(): Promise<PaymentRequest[]> {
    const uid = await this.requireUserId();
    const { data, error } = await this.client
      .from('payment_requests')
      .select(PAYMENT_REQUEST_COLUMNS)
      .eq('student_id', uid)
      .order('created_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as PaymentRequest[];
  }

  async uploadPaymentProof(file: File): Promise<string> {
    const validation = validateProofFile(file);
    if (!validation.ok) {
      throw new AppError(validation.code);
    }
    const uid = await this.requireUserId();
    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const uuid =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : String(Date.now());
    const path = `${uid}/${uuid}.${safeExt}`;

    const { error } = await this.client.storage.from('payment-proofs').upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

    if (error) throw normalizeError(error);
    return path;
  }

  async deletePaymentProof(proofPath: string): Promise<void> {
    await this.client.storage.from('payment-proofs').remove([proofPath]);
  }

  async getPaymentProofSignedUrl(proofPath: string): Promise<string | null> {
    const { data, error } = await this.client.storage
      .from('payment-proofs')
      .createSignedUrl(proofPath, 120);
    if (error) return null;
    return data?.signedUrl ?? null;
  }

  async createPaymentRequest(input: {
    term_id: string;
    sender_phone: string;
    proof_path: string | null;
  }): Promise<PaymentRequest> {
    const { data, error } = await this.client.rpc('create_payment_request', {
      p_term_id: input.term_id,
      p_sender_phone: input.sender_phone,
      p_proof_path: input.proof_path,
    });
    if (error) throw normalizeError(error);
    return data as PaymentRequest;
  }

  async getMyExams(): Promise<MyExamRow[]> {
    const { data, error } = await this.client.rpc('my_exams');
    if (error) throw normalizeError(error);
    return (data ?? []) as MyExamRow[];
  }

  async startAttempt(examId: string): Promise<string> {
    const { data, error } = await this.client.rpc('start_attempt', {
      p_exam_id: examId,
    });
    if (error) throw normalizeError(error);
    return String(data);
  }

  async getAttemptPaper(attemptId: string): Promise<AttemptPaper> {
    const { data, error } = await this.client.rpc('get_attempt_paper', {
      p_attempt_id: attemptId,
    });
    if (error) throw normalizeError(error);
    return data as AttemptPaper;
  }

  async saveAnswer(input: {
    attempt_id: string;
    question_id: string;
    option_id: string | null;
    text: string | null;
  }): Promise<void> {
    const { error } = await this.client.rpc('save_answer', {
      p_attempt_id: input.attempt_id,
      p_question_id: input.question_id,
      p_option_id: input.option_id,
      p_text: input.text,
    });
    if (error) throw normalizeError(error);
  }

  async attemptHeartbeat(attemptId: string): Promise<AttemptHeartbeatResult> {
    const { data, error } = await this.client.rpc('attempt_heartbeat', {
      p_attempt_id: attemptId,
    });
    if (error) throw normalizeError(error);
    return data as AttemptHeartbeatResult;
  }

  async submitAttempt(attemptId: string): Promise<'submitted' | 'auto_submitted'> {
    const { data, error } = await this.client.rpc('submit_attempt', {
      p_attempt_id: attemptId,
    });
    if (error) throw normalizeError(error);
    return data === 'auto_submitted' ? 'auto_submitted' : 'submitted';
  }

  async getMyResults(): Promise<ExamResultRow[]> {
    const { data, error } = await this.client.rpc('my_results');
    if (error) throw normalizeError(error);
    return (data ?? []) as ExamResultRow[];
  }

  async getNotifications(page: number, pageSize = 20): Promise<PaginatedNotifications> {
    const uid = await this.requireUserId();
    const from = Math.max(0, (page - 1) * pageSize);
    const to = from + pageSize - 1;

    const [listRes, unreadCount] = await Promise.all([
      this.client
        .from('notifications')
        .select(NOTIFICATION_COLUMNS, { count: 'exact' })
        .eq('student_id', uid)
        .order('created_at', { ascending: false })
        .range(from, to),
      this.getUnreadNotificationsCount(),
    ]);

    if (listRes.error) throw normalizeError(listRes.error);

    return {
      items: (listRes.data ?? []) as NotificationRow[],
      total: listRes.count ?? 0,
      unreadCount,
    };
  }

  async getUnreadNotificationsCount(): Promise<number> {
    const uid = await this.requireUserId();
    const { count, error } = await this.client
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('student_id', uid)
      .is('read_at', null);

    if (error) throw normalizeError(error);
    return count ?? 0;
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    const uid = await this.requireUserId();
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('student_id', uid);

    if (error) throw normalizeError(error);
  }

  async markAllNotificationsRead(): Promise<void> {
    const uid = await this.requireUserId();
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('student_id', uid)
      .is('read_at', null);

    if (error) throw normalizeError(error);
  }

  async getYearEndReports(): Promise<YearEndReport[]> {
    const uid = await this.requireUserId();
    const { data, error } = await this.client
      .from('year_end_reports')
      .select(YEAR_END_REPORT_COLUMNS)
      .eq('student_id', uid)
      .order('generated_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as YearEndReport[];
  }

  async getReportUrl(_pdfPath: string): Promise<string> {
    throw new AppError('NOT_WIRED');
  }
}
