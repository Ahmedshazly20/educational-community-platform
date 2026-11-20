import type {
  AnswerQuickQuestionResult,
  AttemptHeartbeatResult,
  AttemptPaper,
  AttemptPaperQuestion,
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
import { computeAccessState, hasTermAccess } from '../../lib/access';
import { isValidEgyptPhone, normalizeDigits, phoneToDerivedEmail, validateProofFile } from '../../lib/device';
import { AppError } from '../../lib/errors';
import {
  createSeedNotifications,
  createSeedPaymentRequests,
  createSeedProgress,
  createSeedStudents,
  createSeedSubscriptions,
  createSeedTerms,
  MOCK_ADMINISTRATIONS,
  MOCK_COURSES,
  MOCK_EXAM_DEFS,
  MOCK_GOVERNORATES,
  MOCK_LESSON_ITEMS,
  MOCK_LESSONS,
  MOCK_PLANS,
  MOCK_QUICK_QUESTIONS,
  MOCK_STAGES,
  MOCK_TRACK_COURSES,
  MOCK_TRACKS,
  MOCK_YEAR_END_REPORTS,
  type MockExamDefinition,
  type MockStudentSeed,
} from './seed';

interface MockAttemptRecord {
  id: string;
  exam_id: string;
  session_id: string;
  student_id: string;
  status: 'in_progress' | 'submitted' | 'auto_submitted';
  started_at_ms: number;
  deadline_at_ms: number;
  last_heartbeat_ms: number;
  submitted_at_ms: number | null;
  question_order: string[];
  option_order: Record<string, string[]>;
  answers: Record<string, { option_id: string | null; text: string | null }>;
}

const MOCK_SESSION_STORAGE_KEY = 'thanaweya_mock_auth_uid';

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const copy = [...items];
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = copy.length - 1; i > 0; i -= 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export class MockStudentApi implements StudentApi {
  private baseNowMs: number;
  private createdRealMs: number;
  private clockOffsetMs = 0;
  private currentUserId: string | null = null;
  private currentDeviceId: string | null = null;
  private activeSessionByStudent = new Map<string, { device_id: string; platform: string }>();
  private students: MockStudentSeed[];
  private staffPhones = new Map<string, { id: string; password: string }>([
    ['01099999999', { id: 'staff-1', password: 'Staff1234' }],
  ]);
  private usedTrialPhones = new Set<string>();
  private usedTrialDevices = new Set<string>();
  private subscriptions: Subscription[];
  private terms = createSeedTerms(Date.now());
  private progress: ItemProgress[];
  private quickAnswers: QuickAnswerRecord[] = [];
  private paymentRequests: PaymentRequest[];
  private proofBlobs = new Map<string, string>();
  private notifications: NotificationRow[];
  private reports: YearEndReport[] = [...MOCK_YEAR_END_REPORTS];
  private examDefs: MockExamDefinition[];
  private attempts: MockAttemptRecord[] = [];
  private authListeners = new Set<(signedIn: boolean) => void>();
  public lessonQuerySpyCount = 0;

  constructor(baseNowMs: number = Date.now(), restoreStorage = true) {
    this.baseNowMs = baseNowMs;
    this.createdRealMs = Date.now();
    this.students = createSeedStudents(baseNowMs);
    this.terms = createSeedTerms(baseNowMs);
    this.subscriptions = createSeedSubscriptions(baseNowMs);
    this.progress = createSeedProgress(baseNowMs);
    this.notifications = createSeedNotifications(baseNowMs);
    this.paymentRequests = createSeedPaymentRequests(baseNowMs);
    this.examDefs = MOCK_EXAM_DEFS.map((e) => ({
      ...e,
      sessions: e.sessions.map((s) => ({ ...s })),
      questions: e.questions.map((q) => ({ ...q, options: [...q.options] })),
    }));

    for (const s of this.students) {
      this.usedTrialPhones.add(s.profile.phone);
      this.usedTrialDevices.add(s.device_id);
      this.activeSessionByStudent.set(s.id, { device_id: s.device_id, platform: 'web' });
    }

    if (restoreStorage) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const savedUid = window.localStorage.getItem(MOCK_SESSION_STORAGE_KEY);
          if (savedUid && (this.students.some((s) => s.id === savedUid) || savedUid === 'staff-1')) {
            this.currentUserId = savedUid;
            const student = this.students.find((s) => s.id === savedUid);
            if (student) {
              this.currentDeviceId = student.device_id;
            }
          }
        }
      } catch {
        // Ignore storage restrictions
      }
    }

    this.registerWindowMock();
  }

  public nowMs(): number {
    return this.baseNowMs + (Date.now() - this.createdRealMs) + this.clockOffsetMs;
  }

  public nowIso(): string {
    return new Date(this.nowMs()).toISOString();
  }

  private persistCurrentUser(uid: string | null): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (uid) {
          window.localStorage.setItem(MOCK_SESSION_STORAGE_KEY, uid);
        } else {
          window.localStorage.removeItem(MOCK_SESSION_STORAGE_KEY);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  private notifyAuth(signedIn: boolean): void {
    for (const listener of this.authListeners) {
      listener(signedIn);
    }
  }

  private requireStudent(): MockStudentSeed {
    if (!this.currentUserId) {
      throw new AppError('UNAUTHENTICATED');
    }
    const student = this.students.find((s) => s.id === this.currentUserId);
    if (!student) {
      throw new AppError('NOT_A_STUDENT');
    }
    if (student.profile.is_blocked) {
      throw new AppError('ACCOUNT_BLOCKED');
    }
    const active = this.activeSessionByStudent.get(student.id);
    if (this.currentDeviceId && active && active.device_id !== this.currentDeviceId) {
      throw new AppError('SESSION_REPLACED');
    }
    return student;
  }

  private requireStudentAllowBlocked(): MockStudentSeed {
    if (!this.currentUserId) {
      throw new AppError('UNAUTHENTICATED');
    }
    const student = this.students.find((s) => s.id === this.currentUserId);
    if (!student) {
      throw new AppError('NOT_A_STUDENT');
    }
    return student;
  }

  private hasStudentTermAccess(student: MockStudentSeed, termId: string): boolean {
    const access = computeAccessState(
      student.profile,
      this.subscriptions.filter((s) => s.student_id === student.id),
      this.terms,
      this.nowMs()
    );
    return hasTermAccess(access, termId);
  }

  private registerWindowMock(): void {
    if (typeof window === 'undefined') return;
    const api = this;
    (window as unknown as { __mock?: unknown }).__mock = {
      setClockOffsetMs: (ms: number) => {
        api.clockOffsetMs = ms;
      },
      advanceTimeMs: (ms: number) => {
        api.clockOffsetMs += ms;
      },
      forceReplaceSession: (platform = 'android') => {
        if (!api.currentUserId) return;
        api.activeSessionByStudent.set(api.currentUserId, {
          device_id: `other-device-${Date.now()}`,
          platform,
        });
      },
      approvePaymentRequest: (requestId: string) => {
        const req = api.paymentRequests.find((r) => r.id === requestId);
        if (!req) return;
        req.status = 'approved';
        req.reviewed_at = api.nowIso();
        const sub: Subscription = {
          id: `sub-${Date.now()}`,
          student_id: req.student_id,
          track_id: req.track_id,
          term_id: req.term_id,
          status: 'active',
          starts_at: api.nowIso(),
          ends_at: new Date(api.nowMs() + 120 * 86_400_000).toISOString(),
          created_at: api.nowIso(),
        };
        api.subscriptions.push(sub);
        api.notifications.unshift({
          id: `notif-${Date.now()}`,
          student_id: req.student_id,
          kind: 'payment_approved',
          title: 'تمت الموافقة على اشتراكك',
          body: 'تم تفعيل اشتراك الترم بنجاح ويمكنك تصفح جميع دروس المسار الآن.',
          data: { term_id: req.term_id },
          read_at: null,
          created_at: api.nowIso(),
        });
      },
      rejectPaymentRequest: (requestId: string, reason = 'صورة الإيصال غير واضحة') => {
        const req = api.paymentRequests.find((r) => r.id === requestId);
        if (!req) return;
        req.status = 'rejected';
        req.reject_reason = reason;
        req.reviewed_at = api.nowIso();
        api.notifications.unshift({
          id: `notif-${Date.now()}`,
          student_id: req.student_id,
          kind: 'payment_rejected',
          title: 'تم رفض طلب الاشتراك',
          body: `السبب: ${reason}. يمكنك إرسال طلب جديد.`,
          data: { term_id: req.term_id },
          read_at: null,
          created_at: api.nowIso(),
        });
      },
      setExamResultsApproved: (examId: string, approved: boolean) => {
        const exam = api.examDefs.find((e) => e.id === examId);
        if (!exam) return;
        exam.results_approved = approved;
        if (approved && api.currentUserId) {
          api.notifications.unshift({
            id: `notif-res-${Date.now()}`,
            student_id: api.currentUserId,
            kind: 'results_available',
            title: `ظهرت نتيجة ${exam.title}`,
            body: 'تم اعتماد الدرجات ويمكنك مراجعتها من صفحة النتائج.',
            data: { exam_id: exam.id },
            read_at: null,
            created_at: api.nowIso(),
          });
        }
      },
      endAllExamSessions: (examId: string) => {
        const exam = api.examDefs.find((e) => e.id === examId);
        if (!exam) return;
        for (const sess of exam.sessions) {
          sess.starts_at_offset_ms = -7200_000;
          sess.ends_at_offset_ms = -1000;
        }
      },
      addYearEndReport: (studentId: string, detailsDeleted = false) => {
        api.reports.push({
          id: `rep-${Date.now()}`,
          student_id: studentId,
          academic_year: '2025/2026',
          pdf_path: `reports/${studentId}/2026.pdf`,
          generated_at: api.nowIso(),
          details_deleted_at: detailsDeleted ? api.nowIso() : null,
        });
      },
      pushNotification: (studentId: string, kind: string, title: string, body: string) => {
        api.notifications.unshift({
          id: `notif-${Date.now()}`,
          student_id: studentId,
          kind,
          title,
          body,
          data: null,
          read_at: null,
          created_at: api.nowIso(),
        });
      },
      getDemoAccounts: () =>
        api.students.map((s) => ({
          id: s.id,
          label: s.label,
          phone: s.profile.phone,
          password: s.password,
        })),
      getStaffAccount: () => ({ phone: '01099999999', password: 'Staff1234', label: 'حساب مشرف (غير طالب)' }),
      getPendingPayments: () => api.paymentRequests.filter((r) => r.status === 'pending'),
    };
  }

  async getSessionContext(): Promise<StudentSessionContext> {
    if (!this.currentUserId) {
      return { user: null, profile: null, isStaffAccount: false };
    }
    if (this.currentUserId.startsWith('staff-')) {
      return {
        user: { id: this.currentUserId, email: 'staff@students.local' },
        profile: null,
        isStaffAccount: true,
      };
    }
    const student = this.students.find((s) => s.id === this.currentUserId);
    if (!student) {
      return { user: null, profile: null, isStaffAccount: false };
    }
    return {
      user: { id: student.id, email: phoneToDerivedEmail(student.profile.phone) },
      profile: { ...student.profile },
      isStaffAccount: false,
    };
  }

  async signUp(
    input: Omit<SignupInput, 'confirm_password' | 'accept_terms'> & { device_id: string }
  ): Promise<Profile> {
    const phone = normalizeDigits(input.phone);
    if (!isValidEgyptPhone(phone)) {
      throw new AppError('INVALID_STUDENT_PHONE');
    }
    if (this.students.some((s) => s.profile.phone === phone)) {
      throw new AppError('USER_ALREADY_REGISTERED');
    }
    const track = MOCK_TRACKS.find((t) => t.id === input.track_id && t.is_active);
    if (!track) {
      throw new AppError('TRIGGER_SIGNUP_ERROR');
    }
    if (input.administration_id) {
      const admin = MOCK_ADMINISTRATIONS.find(
        (a) => a.id === input.administration_id && a.governorate_id === input.governorate_id && a.is_active
      );
      if (!admin) {
        throw new AppError('TRIGGER_SIGNUP_ERROR');
      }
    }

    const repeatClaimant = this.usedTrialPhones.has(phone) || this.usedTrialDevices.has(input.device_id);
    const trialEndsAt = repeatClaimant
      ? new Date(this.nowMs() - 1000).toISOString()
      : new Date(this.nowMs() + 30 * 86_400_000).toISOString();

    this.usedTrialPhones.add(phone);
    this.usedTrialDevices.add(input.device_id);

    const newId = `student-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const profile: Profile = {
      id: newId,
      phone,
      full_name: input.full_name.trim(),
      governorate_id: input.governorate_id,
      administration_id: input.administration_id || null,
      track_id: input.track_id,
      guardian_phone: input.guardian_phone ? normalizeDigits(input.guardian_phone) : null,
      trial_ends_at: trialEndsAt,
      is_blocked: false,
      created_at: this.nowIso(),
    };

    this.students.push({
      id: newId,
      label: profile.full_name,
      password: input.password,
      device_id: input.device_id,
      profile,
    });

    this.currentUserId = newId;
    this.currentDeviceId = input.device_id;
    this.activeSessionByStudent.set(newId, { device_id: input.device_id, platform: 'web' });
    this.persistCurrentUser(newId);
    this.notifyAuth(true);
    return { ...profile };
  }

  async signIn(phoneRaw: string, password: string, device_id: string): Promise<Profile> {
    const phone = normalizeDigits(phoneRaw);
    const staff = this.staffPhones.get(phone);
    if (staff && staff.password === password) {
      this.currentUserId = null;
      this.persistCurrentUser(null);
      throw new AppError('NOT_A_STUDENT');
    }

    const student = this.students.find((s) => s.profile.phone === phone && s.password === password);
    if (!student) {
      throw new AppError('INVALID_CREDENTIALS');
    }

    this.currentUserId = student.id;
    this.currentDeviceId = device_id;
    this.activeSessionByStudent.set(student.id, { device_id, platform: 'web' });
    this.persistCurrentUser(student.id);
    this.notifyAuth(true);
    return { ...student.profile };
  }

  async signOut(): Promise<void> {
    this.currentUserId = null;
    this.currentDeviceId = null;
    this.persistCurrentUser(null);
    this.notifyAuth(false);
  }

  async registerSession(device_id: string): Promise<void> {
    if (!this.currentUserId) throw new AppError('UNAUTHENTICATED');
    if (!device_id) throw new AppError('DEVICE_ID_REQUIRED');
    this.currentDeviceId = device_id;
    this.activeSessionByStudent.set(this.currentUserId, { device_id, platform: 'web' });
  }

  async isSessionCurrent(): Promise<boolean> {
    if (!this.currentUserId || !this.currentDeviceId) return false;
    const active = this.activeSessionByStudent.get(this.currentUserId);
    if (!active) return true;
    return active.device_id === this.currentDeviceId;
  }

  onAuthStateChange(callback: (signedIn: boolean) => void): () => void {
    this.authListeners.add(callback);
    return () => {
      this.authListeners.delete(callback);
    };
  }

  async getReferenceData(): Promise<ReferenceData> {
    return {
      governorates: MOCK_GOVERNORATES.filter((g) => g.is_active),
      administrations: MOCK_ADMINISTRATIONS.filter((a) => a.is_active),
      stages: MOCK_STAGES.filter((s) => s.is_active),
      tracks: MOCK_TRACKS.filter((t) => t.is_active),
      terms: this.terms.filter((t) => t.is_active),
    };
  }

  async getMySubscriptions(): Promise<Subscription[]> {
    const student = this.requireStudentAllowBlocked();
    return this.subscriptions.filter((s) => s.student_id === student.id).map((s) => ({ ...s }));
  }

  async updateProfile(input: { full_name: string; guardian_phone: string | null }): Promise<Profile> {
    const student = this.requireStudent();
    const rawInput = input as Record<string, unknown>;
    if ('track_id' in rawInput || 'is_blocked' in rawInput || 'trial_ends_at' in rawInput || 'phone' in rawInput) {
      throw new AppError('NOT_ALLOWED');
    }
    const trimmedName = input.full_name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 100) {
      throw new AppError('INVALID_ANSWER');
    }
    if (input.guardian_phone && !isValidEgyptPhone(input.guardian_phone)) {
      throw new AppError('INVALID_STUDENT_PHONE');
    }
    student.profile.full_name = trimmedName;
    student.profile.guardian_phone = input.guardian_phone ? normalizeDigits(input.guardian_phone) : null;
    return { ...student.profile };
  }

  async getTrackCourses(trackId: string): Promise<TrackCourse[]> {
    this.requireStudent();
    return MOCK_TRACK_COURSES.filter((tc) => tc.track_id === trackId)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((tc) => {
        const course = MOCK_COURSES.find((c) => c.id === tc.course_id && c.is_active);
        return course ? { ...tc, course: { ...course } } : null;
      })
      .filter((x): x is TrackCourse => x !== null);
  }

  async getAllCoursesMap(): Promise<Record<string, Course>> {
    const map: Record<string, Course> = {};
    for (const c of MOCK_COURSES) {
      map[c.id] = { ...c };
    }
    return map;
  }

  async getItemProgress(): Promise<ItemProgress[]> {
    const student = this.requireStudentAllowBlocked();
    return this.progress
      .filter((p) => p.student_id === student.id)
      .sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime())
      .map((p) => ({ ...p }));
  }

  async getLessonsForCourseTerm(courseId: string, termId: string): Promise<Lesson[]> {
    const student = this.requireStudent();
    this.lessonQuerySpyCount += 1;
    if (!this.hasStudentTermAccess(student, termId)) {
      return [];
    }
    const belongsToTrack = MOCK_TRACK_COURSES.some(
      (tc) => tc.track_id === student.profile.track_id && tc.course_id === courseId
    );
    if (!belongsToTrack) {
      return [];
    }
    return MOCK_LESSONS.filter(
      (l) => l.course_id === courseId && l.term_id === termId && l.status === 'published'
    )
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((l) => ({ ...l }));
  }

  async getLessonDetails(lessonId: string): Promise<{ lesson: Lesson | null; items: LessonItem[] }> {
    const student = this.requireStudent();
    const lesson = MOCK_LESSONS.find((l) => l.id === lessonId && l.status === 'published');
    if (!lesson) {
      return { lesson: null, items: [] };
    }
    const belongsToTrack = MOCK_TRACK_COURSES.some(
      (tc) => tc.track_id === student.profile.track_id && tc.course_id === lesson.course_id
    );
    if (!belongsToTrack || !this.hasStudentTermAccess(student, lesson.term_id)) {
      return { lesson: null, items: [] };
    }
    const items = MOCK_LESSON_ITEMS.filter((i) => i.lesson_id === lesson.id)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ ...i }));
    return { lesson: { ...lesson }, items };
  }

  async getLessonItemsCountByCourseTerm(trackId: string): Promise<
    Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }>
  > {
    const student = this.requireStudent();
    const trackCourses = await this.getTrackCourses(trackId);
    const courseIds = new Set(trackCourses.map((tc) => tc.course_id));
    const completedSet = new Set(
      this.progress
        .filter((p) => p.student_id === student.id && p.status === 'completed')
        .map((p) => p.item_id)
    );

    const map = new Map<string, { course_id: string; term_id: string; total_items: number; completed_items: number }>();
    for (const lesson of MOCK_LESSONS) {
      if (lesson.status !== 'published') continue;
      if (!courseIds.has(lesson.course_id)) continue;
      if (!this.hasStudentTermAccess(student, lesson.term_id)) continue;
      const items = MOCK_LESSON_ITEMS.filter((i) => i.lesson_id === lesson.id);
      const key = `${lesson.course_id}::${lesson.term_id}`;
      const existing = map.get(key) ?? {
        course_id: lesson.course_id,
        term_id: lesson.term_id,
        total_items: 0,
        completed_items: 0,
      };
      for (const item of items) {
        existing.total_items += 1;
        if (completedSet.has(item.id)) existing.completed_items += 1;
      }
      map.set(key, existing);
    }
    return Array.from(map.values());
  }

  async markItemProgress(itemId: string, status: ProgressStatus): Promise<void> {
    const student = this.requireStudent();
    const item = MOCK_LESSON_ITEMS.find((i) => i.id === itemId);
    if (!item) throw new AppError('NOT_ALLOWED');
    const lesson = MOCK_LESSONS.find((l) => l.id === item.lesson_id && l.status === 'published');
    if (!lesson || !this.hasStudentTermAccess(student, lesson.term_id)) {
      throw new AppError('NOT_ALLOWED');
    }

    const existing = this.progress.find((p) => p.student_id === student.id && p.item_id === itemId);
    const now = this.nowIso();
    if (!existing) {
      this.progress.push({
        id: `prog-${Date.now()}-${Math.random()}`,
        student_id: student.id,
        item_id: itemId,
        status,
        opened_at: now,
        completed_at: status === 'completed' ? now : null,
      });
    } else if (existing.status !== 'completed' && status === 'completed') {
      existing.status = 'completed';
      existing.completed_at = now;
    }
  }

  async getQuickQuestions(itemId: string): Promise<{
    questions: QuickQuestion[];
    optionsByQuestion: Record<string, QuickQuestionOption[]>;
    previousAnswers: Record<string, QuickAnswerRecord>;
  }> {
    const student = this.requireStudent();
    const item = MOCK_LESSON_ITEMS.find((i) => i.id === itemId);
    if (!item) return { questions: [], optionsByQuestion: {}, previousAnswers: {} };
    const lesson = MOCK_LESSONS.find((l) => l.id === item.lesson_id && l.status === 'published');
    if (!lesson || !this.hasStudentTermAccess(student, lesson.term_id)) {
      throw new AppError('NOT_ALLOWED');
    }

    const rawQuestions = MOCK_QUICK_QUESTIONS.filter((q) => q.item_id === itemId).sort(
      (a, b) => a.sort_order - b.sort_order
    );

    const questions: QuickQuestion[] = rawQuestions.map((q) => ({
      id: q.id,
      item_id: q.item_id,
      prompt: q.prompt,
      sort_order: q.sort_order,
    }));

    const optionsByQuestion: Record<string, QuickQuestionOption[]> = {};
    for (const q of rawQuestions) {
      optionsByQuestion[q.id] = q.options
        .map((o) => ({
          id: o.id,
          question_id: o.question_id,
          text: o.text,
          sort_order: o.sort_order,
        }))
        .sort((a, b) => a.sort_order - b.sort_order);
    }

    const previousAnswers: Record<string, QuickAnswerRecord> = {};
    for (const q of rawQuestions) {
      const prev = this.quickAnswers.find(
        (a) => a.student_id === student.id && a.question_id === q.id
      );
      if (prev) previousAnswers[q.id] = { ...prev };
    }

    return { questions, optionsByQuestion, previousAnswers };
  }

  async answerQuickQuestion(questionId: string, optionId: string): Promise<AnswerQuickQuestionResult> {
    const student = this.requireStudent();
    const question = MOCK_QUICK_QUESTIONS.find((q) => q.id === questionId);
    if (!question) throw new AppError('QUESTION_NOT_FOUND');
    const item = MOCK_LESSON_ITEMS.find((i) => i.id === question.item_id);
    const lesson = item ? MOCK_LESSONS.find((l) => l.id === item.lesson_id) : null;
    if (!lesson || !this.hasStudentTermAccess(student, lesson.term_id)) {
      throw new AppError('NOT_ALLOWED');
    }

    const selected = question.options.find((o) => o.id === optionId);
    if (!selected) throw new AppError('OPTION_NOT_FOUND');
    const correct = question.options.find((o) => o.is_correct) ?? selected;

    const existing = this.quickAnswers.find(
      (a) => a.student_id === student.id && a.question_id === questionId
    );
    if (!existing) {
      this.quickAnswers.push({
        id: `qa-${Date.now()}`,
        student_id: student.id,
        question_id: questionId,
        selected_option_id: optionId,
        is_correct: selected.is_correct,
        attempts_count: 1,
        first_attempt_correct: selected.is_correct,
        answered_at: this.nowIso(),
      });
    } else {
      existing.selected_option_id = optionId;
      existing.is_correct = selected.is_correct;
      existing.attempts_count += 1;
      existing.answered_at = this.nowIso();
    }

    return {
      is_correct: selected.is_correct,
      correct_option_id: correct.id,
      explanation: question.explanation,
    };
  }

  async getPlansForTrack(trackId: string): Promise<Plan[]> {
    this.requireStudentAllowBlocked();
    return MOCK_PLANS.filter((p) => p.track_id === trackId && p.is_active).map((p) => ({ ...p }));
  }

  async getPaymentRequests(): Promise<PaymentRequest[]> {
    const student = this.requireStudentAllowBlocked();
    return this.paymentRequests
      .filter((r) => r.student_id === student.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((r) => ({ ...r }));
  }

  async uploadPaymentProof(file: File): Promise<string> {
    const student = this.requireStudent();
    const check = validateProofFile(file);
    if (!check.ok) throw new AppError(check.code);
    const path = `${student.id}/${Date.now()}-${file.name}`;
    try {
      const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : `mock://proof/${path}`;
      this.proofBlobs.set(path, url);
    } catch {
      this.proofBlobs.set(path, `mock://proof/${path}`);
    }
    return path;
  }

  async deletePaymentProof(proofPath: string): Promise<void> {
    this.proofBlobs.delete(proofPath);
  }

  async getPaymentProofSignedUrl(proofPath: string): Promise<string | null> {
    return this.proofBlobs.get(proofPath) ?? null;
  }

  async createPaymentRequest(input: {
    term_id: string;
    sender_phone: string;
    proof_path: string | null;
  }): Promise<PaymentRequest> {
    const student = this.requireStudent();
    const phone = normalizeDigits(input.sender_phone);
    if (!isValidEgyptPhone(phone)) {
      throw new AppError('INVALID_STUDENT_PHONE');
    }
    if (input.proof_path && !input.proof_path.startsWith(`${student.id}/`)) {
      throw new AppError('INVALID_PROOF_PATH');
    }

    const plan = MOCK_PLANS.find(
      (p) => p.track_id === student.profile.track_id && p.term_id === input.term_id && p.is_active
    );
    if (!plan) {
      throw new AppError('NO_PLAN_FOR_TRACK_TERM');
    }

    const hasSub = this.subscriptions.some(
      (s) =>
        s.student_id === student.id &&
        s.term_id === input.term_id &&
        s.track_id === student.profile.track_id &&
        s.status === 'active' &&
        new Date(s.ends_at).getTime() > this.nowMs()
    );
    if (hasSub) {
      throw new AppError('ALREADY_SUBSCRIBED');
    }

    const hasPending = this.paymentRequests.some(
      (r) => r.student_id === student.id && r.term_id === input.term_id && r.status === 'pending'
    );
    if (hasPending) {
      throw new AppError('PENDING_REQUEST_EXISTS');
    }

    const created: PaymentRequest = {
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      student_id: student.id,
      track_id: student.profile.track_id,
      term_id: input.term_id,
      plan_id: plan.id,
      amount_egp: plan.price_egp,
      sender_phone: phone,
      proof_path: input.proof_path,
      status: 'pending',
      reject_reason: null,
      created_at: this.nowIso(),
      reviewed_at: null,
    };
    this.paymentRequests.unshift(created);
    return { ...created };
  }

  private autoCheckAttempts(): void {
    const now = this.nowMs();
    for (const att of this.attempts) {
      if (att.status !== 'in_progress') continue;
      const exam = this.examDefs.find((e) => e.id === att.exam_id);
      const graceMs = (exam?.disconnect_grace_seconds ?? 300) * 1000;
      if (now >= att.deadline_at_ms || now - att.last_heartbeat_ms > graceMs) {
        att.status = 'auto_submitted';
        att.submitted_at_ms = now;
      }
    }
  }

  async getMyExams(): Promise<MyExamRow[]> {
    const student = this.requireStudentAllowBlocked();
    this.autoCheckAttempts();
    const now = this.nowMs();
    const rows: MyExamRow[] = [];

    for (const exam of this.examDefs) {
      if (exam.track_id !== student.profile.track_id) continue;
      const session = exam.sessions.find((s) => s.governorate_id === student.profile.governorate_id);
      if (!session) continue;

      const startsAtMs = this.baseNowMs + session.starts_at_offset_ms;
      const endsAtMs = this.baseNowMs + session.ends_at_offset_ms;
      const attempt = this.attempts.find(
        (a) => a.exam_id === exam.id && a.student_id === student.id
      );

      let phase: MyExamRow['phase'];
      if (attempt?.status === 'submitted' || attempt?.status === 'auto_submitted') {
        phase = 'submitted';
      } else if (attempt?.status === 'in_progress') {
        phase = 'in_progress';
      } else if (now < startsAtMs) {
        phase = 'upcoming';
      } else if (now <= endsAtMs) {
        phase = 'open';
      } else {
        phase = 'missed';
      }

      const allSessionsEnded = exam.sessions.every(
        (s) => now > this.baseNowMs + s.ends_at_offset_ms
      );

      rows.push({
        exam_id: exam.id,
        title: exam.title,
        course_id: exam.course_id,
        term_id: exam.term_id,
        session_id: session.id,
        session_name: session.name,
        starts_at: new Date(startsAtMs).toISOString(),
        ends_at: new Date(endsAtMs).toISOString(),
        duration_minutes: exam.duration_minutes,
        phase,
        has_access: this.hasStudentTermAccess(student, exam.term_id),
        attempt_id: attempt?.id ?? null,
        result_visible: exam.results_approved && allSessionsEnded && Boolean(attempt),
        server_now: this.nowIso(),
      });
    }

    return rows;
  }

  async startAttempt(examId: string): Promise<string> {
    const student = this.requireStudent();
    this.autoCheckAttempts();
    const exam = this.examDefs.find((e) => e.id === examId);
    if (!exam || exam.track_id !== student.profile.track_id) {
      throw new AppError('EXAM_NOT_AVAILABLE');
    }
    const session = exam.sessions.find((s) => s.governorate_id === student.profile.governorate_id);
    if (!session) {
      throw new AppError('NOT_IN_AUDIENCE');
    }
    if (!this.hasStudentTermAccess(student, exam.term_id)) {
      throw new AppError('NO_ACTIVE_SUBSCRIPTION');
    }

    const existing = this.attempts.find((a) => a.exam_id === exam.id && a.student_id === student.id);
    if (existing) {
      if (existing.status !== 'in_progress') {
        throw new AppError('ALREADY_SUBMITTED');
      }
      return existing.id;
    }

    const now = this.nowMs();
    const startsAtMs = this.baseNowMs + session.starts_at_offset_ms;
    const endsAtMs = this.baseNowMs + session.ends_at_offset_ms;
    const lateCloseMs = startsAtMs + exam.late_entry_minutes * 60_000;

    if (now < startsAtMs) {
      throw new AppError('NOT_STARTED');
    }
    if (now > lateCloseMs || now > endsAtMs) {
      throw new AppError('ENTRY_CLOSED');
    }

    const mcqIds = deterministicShuffle(
      exam.questions.filter((q) => q.type === 'mcq').map((q) => q.id),
      `${student.id}:${exam.id}:q`
    );
    const essayIds = deterministicShuffle(
      exam.questions.filter((q) => q.type === 'essay').map((q) => q.id),
      `${student.id}:${exam.id}:e`
    );
    const questionOrder = [...mcqIds, ...essayIds];

    const optionOrder: Record<string, string[]> = {};
    for (const q of exam.questions) {
      if (q.type === 'mcq') {
        optionOrder[q.id] = deterministicShuffle(
          q.options.map((o) => o.id),
          `${student.id}:${exam.id}:${q.id}`
        );
      }
    }

    const deadlineAtMs = Math.min(endsAtMs, now + exam.duration_minutes * 60_000);
    const attempt: MockAttemptRecord = {
      id: `att-${student.id}-${exam.id}`,
      exam_id: exam.id,
      session_id: session.id,
      student_id: student.id,
      status: 'in_progress',
      started_at_ms: now,
      deadline_at_ms: deadlineAtMs,
      last_heartbeat_ms: now,
      submitted_at_ms: null,
      question_order: questionOrder,
      option_order: optionOrder,
      answers: {},
    };

    this.attempts.push(attempt);
    return attempt.id;
  }

  async getAttemptPaper(attemptId: string): Promise<AttemptPaper> {
    const student = this.requireStudent();
    this.autoCheckAttempts();
    const attempt = this.attempts.find(
      (a) => a.id === attemptId && a.student_id === student.id
    );
    if (!attempt) {
      throw new AppError('ATTEMPT_NOT_FOUND');
    }
    if (attempt.status !== 'in_progress') {
      throw new AppError('ATTEMPT_CLOSED');
    }

    const exam = this.examDefs.find((e) => e.id === attempt.exam_id);
    if (!exam) throw new AppError('EXAM_NOT_AVAILABLE');

    const now = this.nowMs();
    const remainingSeconds = Math.max(0, Math.floor((attempt.deadline_at_ms - now) / 1000));

    const questions: AttemptPaperQuestion[] = attempt.question_order
      .map((qId, idx) => {
        const q = exam.questions.find((item) => item.id === qId);
        if (!q) return null;
        const optIds = attempt.option_order[q.id] ?? q.options.map((o) => o.id);
        const options = optIds
          .map((oid) => q.options.find((o) => o.id === oid))
          .filter((o): o is { id: string; text_html: string } => Boolean(o))
          .map((o) => ({ id: o.id, text_html: o.text_html }));
        const saved = attempt.answers[q.id] ?? { option_id: null, text: null };
        return {
          id: q.id,
          position: idx + 1,
          type: q.type,
          prompt_html: q.prompt_html,
          points: q.points,
          options,
          answer: {
            option_id: saved.option_id,
            text: saved.text,
          },
        };
      })
      .filter((q): q is AttemptPaperQuestion => q !== null);

    return {
      attempt: {
        id: attempt.id,
        status: attempt.status,
        deadline_at: new Date(attempt.deadline_at_ms).toISOString(),
        server_now: this.nowIso(),
        remaining_seconds: remainingSeconds,
      },
      questions,
    };
  }

  async saveAnswer(input: {
    attempt_id: string;
    question_id: string;
    option_id: string | null;
    text: string | null;
  }): Promise<void> {
    const student = this.requireStudent();
    this.autoCheckAttempts();
    const attempt = this.attempts.find(
      (a) => a.id === input.attempt_id && a.student_id === student.id
    );
    if (!attempt) throw new AppError('ATTEMPT_NOT_FOUND');
    if (attempt.status !== 'in_progress') {
      throw new AppError('ATTEMPT_CLOSED');
    }
    const now = this.nowMs();
    if (now >= attempt.deadline_at_ms) {
      attempt.status = 'auto_submitted';
      attempt.submitted_at_ms = now;
      throw new AppError('TIME_UP');
    }

    const exam = this.examDefs.find((e) => e.id === attempt.exam_id);
    const question = exam?.questions.find((q) => q.id === input.question_id);
    if (!question) throw new AppError('QUESTION_NOT_FOUND');

    if (question.type === 'mcq') {
      if (input.text !== null) throw new AppError('INVALID_ANSWER');
      if (input.option_id !== null && !question.options.some((o) => o.id === input.option_id)) {
        throw new AppError('OPTION_NOT_FOUND');
      }
      attempt.answers[question.id] = { option_id: input.option_id, text: null };
    } else {
      if (input.option_id !== null) throw new AppError('INVALID_ANSWER');
      if (input.text && input.text.length > 20000) throw new AppError('INVALID_ANSWER');
      attempt.answers[question.id] = { option_id: null, text: input.text };
    }
    attempt.last_heartbeat_ms = now;
  }

  async attemptHeartbeat(attemptId: string): Promise<AttemptHeartbeatResult> {
    const student = this.requireStudent();
    this.autoCheckAttempts();
    const attempt = this.attempts.find(
      (a) => a.id === attemptId && a.student_id === student.id
    );
    if (!attempt) throw new AppError('ATTEMPT_NOT_FOUND');

    const now = this.nowMs();
    if (attempt.status === 'in_progress') {
      attempt.last_heartbeat_ms = now;
    }
    const remainingSeconds =
      attempt.status === 'in_progress'
        ? Math.max(0, Math.floor((attempt.deadline_at_ms - now) / 1000))
        : 0;

    return {
      status: attempt.status,
      server_now: this.nowIso(),
      remaining_seconds: remainingSeconds,
    };
  }

  async submitAttempt(attemptId: string): Promise<'submitted' | 'auto_submitted'> {
    const student = this.requireStudent();
    this.autoCheckAttempts();
    const attempt = this.attempts.find(
      (a) => a.id === attemptId && a.student_id === student.id
    );
    if (!attempt) throw new AppError('ATTEMPT_NOT_FOUND');
    if (attempt.status === 'submitted' || attempt.status === 'auto_submitted') {
      return attempt.status;
    }
    attempt.status = 'submitted';
    attempt.submitted_at_ms = this.nowMs();
    return 'submitted';
  }

  async getMyResults(): Promise<ExamResultRow[]> {
    const student = this.requireStudentAllowBlocked();
    this.autoCheckAttempts();
    const now = this.nowMs();
    const rows: ExamResultRow[] = [];

    for (const exam of this.examDefs) {
      if (!exam.results_approved) continue;
      const allSessionsEnded = exam.sessions.every(
        (s) => now > this.baseNowMs + s.ends_at_offset_ms
      );
      if (!allSessionsEnded) continue;

      const attempt = this.attempts.find(
        (a) =>
          a.exam_id === exam.id &&
          a.student_id === student.id &&
          (a.status === 'submitted' || a.status === 'auto_submitted')
      );
      if (!attempt) continue;

      let mcqScore = 0;
      let essayScore = 0;
      let maxScore = 0;

      for (const q of exam.questions) {
        maxScore += q.points;
        const ans = attempt.answers[q.id];
        if (q.type === 'mcq') {
          if (ans?.option_id && ans.option_id === q.correct_option_id) {
            mcqScore += q.points;
          }
        } else {
          // Deterministic essay grading simulation when non-empty
          if (ans?.text && ans.text.trim().length > 0) {
            essayScore += Math.max(1, q.points - 1);
          }
        }
      }

      rows.push({
        exam_id: exam.id,
        exam_title: exam.title,
        course_id: exam.course_id,
        term_id: exam.term_id,
        mcq_score: mcqScore,
        essay_score: essayScore,
        total_score: mcqScore + essayScore,
        max_score: maxScore,
        submitted_at: new Date(attempt.submitted_at_ms ?? now).toISOString(),
      });
    }

    return rows;
  }

  async getNotifications(page: number, pageSize = 20): Promise<PaginatedNotifications> {
    const student = this.requireStudentAllowBlocked();
    const own = this.notifications
      .filter((n) => n.student_id === student.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const start = Math.max(0, (page - 1) * pageSize);
    const items = own.slice(start, start + pageSize).map((n) => ({ ...n }));
    const unreadCount = own.filter((n) => n.read_at === null).length;

    return {
      items,
      total: own.length,
      unreadCount,
    };
  }

  async getUnreadNotificationsCount(): Promise<number> {
    const student = this.requireStudentAllowBlocked();
    return this.notifications.filter(
      (n) => n.student_id === student.id && n.read_at === null
    ).length;
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    const student = this.requireStudentAllowBlocked();
    const row = this.notifications.find(
      (n) => n.id === notificationId && n.student_id === student.id
    );
    if (row && row.read_at === null) {
      row.read_at = this.nowIso();
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    const student = this.requireStudentAllowBlocked();
    const now = this.nowIso();
    for (const row of this.notifications) {
      if (row.student_id === student.id && row.read_at === null) {
        row.read_at = now;
      }
    }
  }

  async getYearEndReports(): Promise<YearEndReport[]> {
    const student = this.requireStudentAllowBlocked();
    return this.reports.filter((r) => r.student_id === student.id).map((r) => ({ ...r }));
  }

  async getReportUrl(_pdfPath: string): Promise<string> {
    throw new AppError('NOT_WIRED');
  }
}
