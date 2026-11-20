import type { SupabaseClient } from '@supabase/supabase-js';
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
  UploadableProof,
  YearEndReport,
} from '../client';
import { normalizeDigits, phoneToDerivedEmail } from '../client';
import { AppError, normalizeError } from '../../lib/errors';

const PROFILE_COLUMNS =
  'id,phone,full_name,governorate_id,administration_id,track_id,guardian_phone,trial_ends_at,is_blocked,created_at';
const SUBSCRIPTION_COLUMNS = 'id,student_id,track_id,term_id,status,starts_at,ends_at,created_at';
const LESSON_COLUMNS = 'id,course_id,term_id,title,summary,sort_order,status';
const LESSON_ITEM_COLUMNS =
  'id,lesson_id,item_type,title,sort_order,body_html,url,link_kind,android_only';
const ITEM_PROGRESS_COLUMNS = 'student_id,item_id,status,completed_at';
const QUICK_QUESTION_COLUMNS = 'id,item_id,prompt,sort_order';
const QUICK_OPTION_COLUMNS = 'id,question_id,text,sort_order';
const QUICK_ANSWER_COLUMNS =
  'student_id,question_id,option_id,is_correct,attempts,answered_at';
const PAYMENT_REQUEST_COLUMNS =
  'id,student_id,track_id,term_id,plan_id,amount_egp,sender_phone,proof_path,status,reject_reason,created_at,reviewed_at';
const NOTIFICATION_COLUMNS = 'id,user_id,kind,title,body,data,read_at,created_at';
const YEAR_END_REPORT_COLUMNS =
  'id,student_id,academic_year,pdf_path,generated_at,details_deleted_at';

export class SupabaseStudentApi implements StudentApi {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  private async requireUserId(): Promise<string> {
    const { data, error } = await this.client.auth.getUser();
    if (error || !data.user) {
      throw new AppError('UNAUTHENTICATED');
    }
    return data.user.id;
  }

  // ---------- Auth & Session ----------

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
      profile: profile as unknown as Profile,
      isStaffAccount: false,
    };
  }

  async signUp(input: Omit<SignupInput, 'confirm_password' | 'accept_terms'> & { device_id: string }): Promise<Profile> {
    const phone = normalizeDigits(input.phone);
    const email = phoneToDerivedEmail(phone);

    const { data, error } = await this.client.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name.trim(),
          governorate_id: input.governorate_id,
          administration_id: input.administration_id || null,
          track_id: input.track_id,
          guardian_phone: input.guardian_phone ? normalizeDigits(input.guardian_phone) : null,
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

    // Register initial session
    await this.registerSession(input.device_id, 'android');

    // Fetch the trigger-created profile
    const { data: profile, error: profileError } = await this.client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      throw new AppError('TRIGGER_SIGNUP_ERROR');
    }

    return profile as unknown as Profile;
  }

  async signIn(phoneRaw: string, password: string, device_id: string): Promise<Profile> {
    const phone = normalizeDigits(phoneRaw);
    const email = phoneToDerivedEmail(phone);

    const { data, error } = await this.client.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw normalizeError(error);
    }

    if (!data.user) {
      throw new AppError('INVALID_CREDENTIALS');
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

    await this.registerSession(device_id, 'android');
    return profile as unknown as Profile;
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut();
    if (error) {
      throw normalizeError(error);
    }
  }

  async registerSession(device_id: string, platform: 'android' | 'web' = 'android'): Promise<void> {
    const { error } = await this.client.rpc('register_session', {
      p_device_id: device_id,
      p_platform: platform,
    });
    if (error) {
      throw normalizeError(error);
    }
  }

  async isSessionCurrent(): Promise<boolean> {
    const { data, error } = await this.client.rpc('session_is_current');
    if (error) {
      const norm = normalizeError(error);
      if (norm.code === 'SESSION_REPLACED') return false;
      throw norm;
    }
    return Boolean(data);
  }

  onAuthStateChange(callback: (signedIn: boolean) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((event) => {
      callback(event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED');
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }

  // ---------- Reference & Subscriptions ----------

  async getReferenceData(): Promise<ReferenceData> {
    const [govRes, admRes, stgRes, trkRes, trmRes] = await Promise.all([
      this.client.from('governorates').select('id,name_ar,sort_order').order('sort_order'),
      this.client
        .from('administrations')
        .select('id,governorate_id,name_ar,is_active')
        .eq('is_active', true)
        .order('name_ar'),
      this.client.from('stages').select('id,name_ar,sort_order').order('sort_order'),
      this.client
        .from('tracks')
        .select('id,stage_id,name_ar,sort_order,is_active')
        .eq('is_active', true)
        .order('sort_order'),
      this.client.from('terms').select('id,name_ar,sort_order,access_ends_at').order('sort_order'),
    ]);

    if (govRes.error) throw normalizeError(govRes.error);
    if (admRes.error) throw normalizeError(admRes.error);
    if (stgRes.error) throw normalizeError(stgRes.error);
    if (trkRes.error) throw normalizeError(trkRes.error);
    if (trmRes.error) throw normalizeError(trmRes.error);

    return {
      governorates: (govRes.data ?? []) as ReferenceData['governorates'],
      administrations: (admRes.data ?? []) as ReferenceData['administrations'],
      stages: (stgRes.data ?? []) as ReferenceData['stages'],
      tracks: (trkRes.data ?? []) as ReferenceData['tracks'],
      terms: (trmRes.data ?? []) as ReferenceData['terms'],
    };
  }

  async getMySubscriptions(): Promise<Subscription[]> {
    const userId = await this.requireUserId();
    const { data, error } = await this.client
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .eq('student_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as unknown as Subscription[];
  }

  // ---------- Profile ----------

  async updateProfile(input: { full_name: string; guardian_phone: string | null }): Promise<Profile> {
    const userId = await this.requireUserId();
    const payload: { full_name: string; guardian_phone: string | null } = {
      full_name: input.full_name.trim(),
      guardian_phone: input.guardian_phone ? normalizeDigits(input.guardian_phone) : null,
    };

    const { data, error } = await this.client
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single();

    if (error) throw normalizeError(error);
    return data as unknown as Profile;
  }

  // ---------- Courses & Learning ----------

  async getTrackCourses(trackId: string): Promise<TrackCourse[]> {
    const { data, error } = await this.client
      .from('track_courses')
      .select('track_id,course_id,sort_order,courses!inner(id,name_ar,icon_key,sort_order,is_active)')
      .eq('track_id', trackId)
      .eq('courses.is_active', true)
      .order('sort_order');

    if (error) throw normalizeError(error);

    return (data ?? []).map((row: any) => ({
      track_id: row.track_id,
      course_id: row.course_id,
      sort_order: row.sort_order,
      course: row.courses as Course,
    }));
  }

  async getAllCoursesMap(): Promise<Record<string, Course>> {
    const { data, error } = await this.client
      .from('courses')
      .select('id,name_ar,icon_key,sort_order,is_active')
      .eq('is_active', true);

    if (error) throw normalizeError(error);

    const map: Record<string, Course> = {};
    for (const c of data ?? []) {
      map[c.id] = c as Course;
    }
    return map;
  }

  async getItemProgress(): Promise<ItemProgress[]> {
    const userId = await this.requireUserId();
    const { data, error } = await this.client
      .from('item_progress')
      .select(ITEM_PROGRESS_COLUMNS)
      .eq('student_id', userId);

    if (error) throw normalizeError(error);
    return (data ?? []) as unknown as ItemProgress[];
  }

  async getLessonsForCourseTerm(courseId: string, termId: string): Promise<Lesson[]> {
    const { data, error } = await this.client
      .from('lessons')
      .select(LESSON_COLUMNS)
      .eq('course_id', courseId)
      .eq('term_id', termId)
      .eq('status', 'published')
      .order('sort_order');

    if (error) throw normalizeError(error);
    return (data ?? []) as unknown as Lesson[];
  }

  async getLessonDetails(lessonId: string): Promise<{ lesson: Lesson | null; items: LessonItem[] }> {
    const [lessonRes, itemsRes] = await Promise.all([
      this.client
        .from('lessons')
        .select(LESSON_COLUMNS)
        .eq('id', lessonId)
        .eq('status', 'published')
        .maybeSingle(),
      this.client
        .from('lesson_items')
        .select(LESSON_ITEM_COLUMNS)
        .eq('lesson_id', lessonId)
        .order('sort_order'),
    ]);

    if (lessonRes.error) throw normalizeError(lessonRes.error);
    if (itemsRes.error) throw normalizeError(itemsRes.error);

    return {
      lesson: (lessonRes.data ?? null) as unknown as Lesson | null,
      items: (itemsRes.data ?? []) as unknown as LessonItem[],
    };
  }

  async getLessonItemsCountByCourseTerm(
    trackId: string
  ): Promise<Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }>> {
    const trackCourses = await this.getTrackCourses(trackId);
    const progress = await this.getItemProgress();
    const completedSet = new Set(progress.filter((p) => p.status === 'completed').map((p) => p.item_id));

    const { data: terms, error: termsError } = await this.client
      .from('terms')
      .select('id')
      .order('sort_order');
    if (termsError) throw normalizeError(termsError);

    const result: Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }> = [];

    for (const tc of trackCourses) {
      for (const term of terms ?? []) {
        const { data: items } = await this.client
          .from('lesson_items')
          .select('id,lessons!inner(course_id,term_id,status)')
          .eq('lessons.course_id', tc.course_id)
          .eq('lessons.term_id', term.id)
          .eq('lessons.status', 'published');

        const total = items?.length ?? 0;
        let completed = 0;
        for (const it of items ?? []) {
          if (completedSet.has(it.id)) completed += 1;
        }

        result.push({
          course_id: tc.course_id,
          term_id: term.id,
          total_items: total,
          completed_items: completed,
        });
      }
    }

    return result;
  }

  async markItemProgress(itemId: string, status: ProgressStatus): Promise<void> {
    const { error } = await this.client.rpc('mark_item_progress', {
      p_item_id: itemId,
      p_status: status,
    });
    if (error) throw normalizeError(error);
  }

  // ---------- Quick Questions ----------

  async getQuickQuestions(itemId: string): Promise<{
    questions: QuickQuestion[];
    optionsByQuestion: Record<string, QuickQuestionOption[]>;
    previousAnswers: Record<string, QuickAnswerRecord>;
  }> {
    const userId = await this.requireUserId();

    // Never select 'explanation' per prompt §6.5 & acceptance criteria D7
    const { data: questions, error: qError } = await this.client
      .from('quick_questions')
      .select(QUICK_QUESTION_COLUMNS)
      .eq('item_id', itemId)
      .order('sort_order');

    if (qError) throw normalizeError(qError);

    const questionIds = (questions ?? []).map((q) => q.id);
    const optionsByQuestion: Record<string, QuickQuestionOption[]> = {};
    const previousAnswers: Record<string, QuickAnswerRecord> = {};

    if (questionIds.length > 0) {
      const [optRes, ansRes] = await Promise.all([
        this.client
          .from('v_quick_question_options')
          .select(QUICK_OPTION_COLUMNS)
          .in('question_id', questionIds)
          .order('sort_order'),
        this.client
          .from('quick_answers')
          .select(QUICK_ANSWER_COLUMNS)
          .eq('student_id', userId)
          .in('question_id', questionIds),
      ]);

      if (optRes.error) throw normalizeError(optRes.error);
      if (ansRes.error) throw normalizeError(ansRes.error);

      for (const opt of optRes.data ?? []) {
        if (!optionsByQuestion[opt.question_id]) {
          optionsByQuestion[opt.question_id] = [];
        }
        optionsByQuestion[opt.question_id].push(opt as QuickQuestionOption);
      }

      for (const ans of ansRes.data ?? []) {
        previousAnswers[ans.question_id] = ans as unknown as QuickAnswerRecord;
      }
    }

    return {
      questions: (questions ?? []) as QuickQuestion[],
      optionsByQuestion,
      previousAnswers,
    };
  }

  async answerQuickQuestion(questionId: string, optionId: string): Promise<AnswerQuickQuestionResult> {
    const { data, error } = await this.client.rpc('answer_quick_question', {
      p_question_id: questionId,
      p_option_id: optionId,
    });

    if (error) throw normalizeError(error);
    return data as AnswerQuickQuestionResult;
  }

  // ---------- Plans & Payments ----------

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
    const userId = await this.requireUserId();
    const { data, error } = await this.client
      .from('payment_requests')
      .select(PAYMENT_REQUEST_COLUMNS)
      .eq('student_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as unknown as PaymentRequest[];
  }

  async uploadPaymentProof(proof: UploadableProof): Promise<string> {
    const userId = await this.requireUserId();
    const ext = proof.name.split('.').pop() || 'jpg';
    const filePath = `${userId}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;

    let body: any;
    if (typeof FormData !== 'undefined' && proof.uri) {
      body = new FormData();
      body.append('file', {
        uri: proof.uri,
        name: proof.name,
        type: proof.type,
      } as any);
    } else {
      body = proof;
    }

    const { error } = await this.client.storage.from('payment-proofs').upload(filePath, body, {
      contentType: proof.type,
      upsert: false,
    });

    if (error) throw normalizeError(error);
    return filePath;
  }

  async deletePaymentProof(proofPath: string): Promise<void> {
    const { error } = await this.client.storage.from('payment-proofs').remove([proofPath]);
    if (error) throw normalizeError(error);
  }

  async getPaymentProofSignedUrl(proofPath: string): Promise<string | null> {
    if (!proofPath) return null;
    const { data, error } = await this.client.storage
      .from('payment-proofs')
      .createSignedUrl(proofPath, 3600);

    if (error || !data) return null;
    return data.signedUrl;
  }

  async createPaymentRequest(input: {
    term_id: string;
    sender_phone: string;
    proof_path: string | null;
  }): Promise<PaymentRequest> {
    const phone = normalizeDigits(input.sender_phone);
    const { data, error } = await this.client.rpc('create_payment_request', {
      p_term_id: input.term_id,
      p_sender_phone: phone,
      p_proof_path: input.proof_path,
    });

    if (error) {
      // If RPC fails after upload, clean up proof best effort
      if (input.proof_path) {
        try {
          await this.deletePaymentProof(input.proof_path);
        } catch {
          // best-effort cleanup
        }
      }
      throw normalizeError(error);
    }

    return data as PaymentRequest;
  }

  // ---------- Exams & Results ----------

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
    return data as 'submitted' | 'auto_submitted';
  }

  async getMyResults(): Promise<ExamResultRow[]> {
    const { data, error } = await this.client.rpc('my_results');
    if (error) throw normalizeError(error);
    return (data ?? []) as ExamResultRow[];
  }

  // ---------- Notifications & Year-End Report ----------

  async getNotifications(page: number, pageSize = 20): Promise<PaginatedNotifications> {
    const userId = await this.requireUserId();
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const [itemsRes, unreadRes] = await Promise.all([
      this.client
        .from('notifications')
        .select(NOTIFICATION_COLUMNS, { count: 'exact' })
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, to),
      this.client
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .is('read_at', null),
    ]);

    if (itemsRes.error) throw normalizeError(itemsRes.error);
    if (unreadRes.error) throw normalizeError(unreadRes.error);

    return {
      items: (itemsRes.data ?? []) as unknown as NotificationRow[],
      total: itemsRes.count ?? 0,
      unreadCount: unreadRes.count ?? 0,
    };
  }

  async getUnreadNotificationsCount(): Promise<number> {
    const userId = await this.requireUserId();
    const { count, error } = await this.client
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('read_at', null);

    if (error) throw normalizeError(error);
    return count ?? 0;
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    const userId = await this.requireUserId();
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      .eq('user_id', userId);

    if (error) throw normalizeError(error);
  }

  async markAllNotificationsRead(): Promise<void> {
    const userId = await this.requireUserId();
    const { error } = await this.client
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', userId)
      .is('read_at', null);

    if (error) throw normalizeError(error);
  }

  async getYearEndReports(): Promise<YearEndReport[]> {
    const userId = await this.requireUserId();
    const { data, error } = await this.client
      .from('year_end_reports')
      .select(YEAR_END_REPORT_COLUMNS)
      .eq('student_id', userId)
      .order('generated_at', { ascending: false });

    if (error) throw normalizeError(error);
    return (data ?? []) as unknown as YearEndReport[];
  }

  async getReportUrl(_pdfPath: string): Promise<string> {
    // Gap 5: year-end PDF storage bucket undefined
    throw new AppError('NOT_WIRED');
  }
}
