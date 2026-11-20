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
  UploadableProof,
  YearEndReport,
} from '../client';
import { computeAccessState, hasTermAccess } from '../../lib/access';
import { isValidEgyptPhone, normalizeDigits, phoneToDerivedEmail } from '../client';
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
import type { KeyValueStorage } from '../../lib/storage';
import { MemoryStorage } from '../../lib/storage';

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
  private subscriptions: Subscription[];
  private progress: ItemProgress[];
  private paymentRequests: PaymentRequest[];
  private notifications: NotificationRow[];
  private quickAnswers: QuickAnswerRecord[] = [];
  private examDefs: MockExamDefinition[];
  private attempts = new Map<string, MockAttemptRecord>();
  private trialClaims = new Set<string>(); // "phone:010..." or "dev:..."
  private storage: KeyValueStorage;
  private authListeners = new Set<(signedIn: boolean) => void>();
  private isOffline = false;

  constructor(storage?: KeyValueStorage, initialNowMs?: number) {
    this.storage = storage ?? new MemoryStorage();
    this.createdRealMs = Date.now();
    this.baseNowMs = initialNowMs ?? this.createdRealMs;
    this.students = createSeedStudents(this.baseNowMs);
    this.subscriptions = createSeedSubscriptions(this.baseNowMs);
    this.progress = createSeedProgress(this.baseNowMs);
    this.paymentRequests = createSeedPaymentRequests(this.baseNowMs);
    this.notifications = createSeedNotifications(this.baseNowMs);
    this.examDefs = JSON.parse(JSON.stringify(MOCK_EXAM_DEFS));

    // Register existing students' claims
    for (const s of this.students) {
      this.trialClaims.add(`phone:${s.profile.phone}`);
      this.trialClaims.add(`dev:${s.device_id}`);
      this.activeSessionByStudent.set(s.id, { device_id: s.device_id, platform: 'android' });
    }
  }

  // ---------- Controllable Clock & Testing Hooks ----------

  nowMs(): number {
    return this.baseNowMs + (Date.now() - this.createdRealMs) + this.clockOffsetMs;
  }

  advanceClock(deltaMs: number): void {
    this.clockOffsetMs += deltaMs;
  }

  setClock(absoluteMs: number): void {
    this.clockOffsetMs = absoluteMs - (this.baseNowMs + (Date.now() - this.createdRealMs));
  }

  setOffline(offline: boolean): void {
    this.isOffline = offline;
  }

  replaceSession(studentId: string, newDeviceId = 'dev-other-device', platform = 'web'): void {
    this.activeSessionByStudent.set(studentId, { device_id: newDeviceId, platform });
  }

  approvePaymentRequest(requestId: string): void {
    const req = this.paymentRequests.find((r) => r.id === requestId);
    if (!req) return;
    req.status = 'approved';
    req.reviewed_at = new Date(this.nowMs()).toISOString();

    const existingSub = this.subscriptions.find(
      (s) => s.student_id === req.student_id && s.term_id === req.term_id && s.status === 'active'
    );
    if (!existingSub) {
      this.subscriptions.push({
        id: `sub-${Date.now()}`,
        student_id: req.student_id,
        track_id: req.track_id,
        term_id: req.term_id,
        plan_id: req.plan_id,
        payment_request_id: req.id,
        price_paid_egp: req.amount_egp,
        status: 'active',
        starts_at: new Date(this.nowMs()).toISOString(),
        ends_at: new Date(this.nowMs() + 120 * 86_400_000).toISOString(),
        created_at: new Date(this.nowMs()).toISOString(),
      });
    }

    this.notifications.unshift({
      id: `notif-pay-${Date.now()}`,
      user_id: req.student_id,
      kind: 'payment_approved',
      title: 'تم قبول طلب الاشتراك',
      body: 'تم تفعيل اشتراكك بنجاح وفتح جميع مواد الترم.',
      data: { request_id: req.id, term_id: req.term_id },
      read_at: null,
      created_at: new Date(this.nowMs()).toISOString(),
    });
  }

  rejectPaymentRequest(requestId: string, reason: string): void {
    const req = this.paymentRequests.find((r) => r.id === requestId);
    if (!req) return;
    req.status = 'rejected';
    req.reject_reason = reason;
    req.reviewed_at = new Date(this.nowMs()).toISOString();

    this.notifications.unshift({
      id: `notif-pay-rej-${Date.now()}`,
      user_id: req.student_id,
      kind: 'payment_rejected',
      title: 'تم رفض طلب الاشتراك',
      body: `تم رفض الطلب للسبب الآتي: ${reason}`,
      data: { request_id: req.id, term_id: req.term_id },
      read_at: null,
      created_at: new Date(this.nowMs()).toISOString(),
    });
  }

  setExamResultsApproved(examId: string, approved: boolean): void {
    const exam = this.examDefs.find((e) => e.id === examId);
    if (exam) {
      exam.results_approved = approved;
    }
  }

  // ---------- Private Helpers ----------

  private checkOffline(): void {
    if (this.isOffline) {
      throw new AppError('NETWORK_OFFLINE');
    }
  }

  private async requireStudent(): Promise<Profile> {
    this.checkOffline();
    if (!this.currentUserId) {
      const stored = await this.storage.getItem(MOCK_SESSION_STORAGE_KEY);
      if (stored) {
        this.currentUserId = stored;
      }
    }
    if (!this.currentUserId) {
      throw new AppError('UNAUTHENTICATED');
    }

    const student = this.students.find((s) => s.id === this.currentUserId);
    if (!student) {
      throw new AppError('NOT_A_STUDENT');
    }

    // Check single session
    const active = this.activeSessionByStudent.get(student.id);
    if (active && this.currentDeviceId && active.device_id !== this.currentDeviceId) {
      throw new AppError('SESSION_REPLACED');
    }

    return student.profile;
  }

  // ---------- Auth & Session ----------

  async getSessionContext(): Promise<StudentSessionContext> {
    this.checkOffline();
    if (!this.currentUserId) {
      const stored = await this.storage.getItem(MOCK_SESSION_STORAGE_KEY);
      if (stored) {
        this.currentUserId = stored;
      }
    }

    if (!this.currentUserId) {
      return { user: null, profile: null, isStaffAccount: false };
    }

    const staffEntry = Array.from(this.staffPhones.values()).find((s) => s.id === this.currentUserId);
    if (staffEntry) {
      return {
        user: { id: staffEntry.id, email: 'staff@example.com' },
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
      profile: student.profile,
      isStaffAccount: false,
    };
  }

  async signUp(input: Omit<SignupInput, 'confirm_password' | 'accept_terms'> & { device_id: string }): Promise<Profile> {
    this.checkOffline();
    const phone = normalizeDigits(input.phone);
    if (!isValidEgyptPhone(phone)) {
      throw new AppError('INVALID_STUDENT_PHONE');
    }

    if (this.students.some((s) => s.profile.phone === phone)) {
      throw new AppError('USER_ALREADY_REGISTERED');
    }

    const hasPhoneClaim = this.trialClaims.has(`phone:${phone}`);
    const hasDeviceClaim = this.trialClaims.has(`dev:${input.device_id}`);
    const isRepeat = hasPhoneClaim || hasDeviceClaim;

    const now = this.nowMs();
    const trialDays = isRepeat ? 0 : 30;
    const trialEndsAt = new Date(now + trialDays * 86_400_000).toISOString();

    const studentId = `student-${Date.now()}`;
    const newProfile: Profile = {
      id: studentId,
      phone,
      full_name: input.full_name.trim(),
      guardian_phone: input.guardian_phone ? normalizeDigits(input.guardian_phone) : null,
      governorate_id: input.governorate_id,
      administration_id: input.administration_id || null,
      track_id: input.track_id,
      is_blocked: false,
      trial_started_at: new Date(now).toISOString(),
      trial_ends_at: trialEndsAt,
      android_device_id: input.device_id,
      created_at: new Date(now).toISOString(),
    };

    this.students.push({
      id: studentId,
      label: `${newProfile.full_name} (مسجل جديد)`,
      password: input.password,
      device_id: input.device_id,
      profile: newProfile,
    });

    this.trialClaims.add(`phone:${phone}`);
    this.trialClaims.add(`dev:${input.device_id}`);

    this.currentUserId = studentId;
    this.currentDeviceId = input.device_id;
    this.activeSessionByStudent.set(studentId, { device_id: input.device_id, platform: 'android' });
    await this.storage.setItem(MOCK_SESSION_STORAGE_KEY, studentId);
    this.authListeners.forEach((cb) => cb(true));

    return newProfile;
  }

  async signIn(phoneRaw: string, password: string, device_id: string): Promise<Profile> {
    this.checkOffline();
    const phone = normalizeDigits(phoneRaw);

    // Staff check
    const staffMatch = Array.from(this.staffPhones.entries()).find(([p]) => p === phone);
    if (staffMatch) {
      if (staffMatch[1].password !== password) {
        throw new AppError('INVALID_CREDENTIALS');
      }
      this.currentUserId = staffMatch[1].id;
      this.currentDeviceId = device_id;
      await this.storage.setItem(MOCK_SESSION_STORAGE_KEY, staffMatch[1].id);
      throw new AppError('NOT_A_STUDENT');
    }

    const student = this.students.find((s) => s.profile.phone === phone);
    if (!student || student.password !== password) {
      throw new AppError('INVALID_CREDENTIALS');
    }

    this.currentUserId = student.id;
    this.currentDeviceId = device_id;
    this.activeSessionByStudent.set(student.id, { device_id, platform: 'android' });
    await this.storage.setItem(MOCK_SESSION_STORAGE_KEY, student.id);
    this.authListeners.forEach((cb) => cb(true));

    return student.profile;
  }

  async signOut(): Promise<void> {
    if (this.currentUserId) {
      this.activeSessionByStudent.delete(this.currentUserId);
    }
    this.currentUserId = null;
    this.currentDeviceId = null;
    await this.storage.removeItem(MOCK_SESSION_STORAGE_KEY);
    this.authListeners.forEach((cb) => cb(false));
  }

  async registerSession(device_id: string, platform: 'android' | 'web' = 'android'): Promise<void> {
    this.checkOffline();
    if (!this.currentUserId) throw new AppError('UNAUTHENTICATED');
    this.currentDeviceId = device_id;
    this.activeSessionByStudent.set(this.currentUserId, { device_id, platform });
  }

  async isSessionCurrent(): Promise<boolean> {
    if (this.isOffline) return true;
    if (!this.currentUserId) return false;
    const active = this.activeSessionByStudent.get(this.currentUserId);
    if (!active || !this.currentDeviceId) return true;
    return active.device_id === this.currentDeviceId;
  }

  onAuthStateChange(callback: (signedIn: boolean) => void): () => void {
    this.authListeners.add(callback);
    return () => {
      this.authListeners.delete(callback);
    };
  }

  // ---------- Reference & Access ----------

  async getReferenceData(): Promise<ReferenceData> {
    this.checkOffline();
    return {
      governorates: MOCK_GOVERNORATES,
      administrations: MOCK_ADMINISTRATIONS.filter((a) => a.is_active),
      stages: MOCK_STAGES,
      tracks: MOCK_TRACKS.filter((t) => t.is_active),
      terms: createSeedTerms(this.baseNowMs),
    };
  }

  async getMySubscriptions(): Promise<Subscription[]> {
    const profile = await this.requireStudent();
    return this.subscriptions.filter((s) => s.student_id === profile.id);
  }

  // ---------- Profile ----------

  async updateProfile(input: { full_name: string; guardian_phone: string | null }): Promise<Profile> {
    const profile = await this.requireStudent();
    if (profile.is_blocked) throw new AppError('ACCOUNT_BLOCKED');

    profile.full_name = input.full_name.trim();
    profile.guardian_phone = input.guardian_phone ? normalizeDigits(input.guardian_phone) : null;
    return { ...profile };
  }

  // ---------- Courses & Learning ----------

  async getTrackCourses(trackId: string): Promise<TrackCourse[]> {
    this.checkOffline();
    const mappings = MOCK_TRACK_COURSES.filter((tc) => tc.track_id === trackId);
    const courseMap = new Map(MOCK_COURSES.filter((c) => c.is_active).map((c) => [c.id, c]));

    const result: TrackCourse[] = [];
    for (const m of mappings) {
      const course = courseMap.get(m.course_id);
      if (course) {
        result.push({
          track_id: m.track_id,
          course_id: m.course_id,
          sort_order: m.sort_order,
          course,
        });
      }
    }
    result.sort((a, b) => a.sort_order - b.sort_order);
    return result;
  }

  async getAllCoursesMap(): Promise<Record<string, Course>> {
    this.checkOffline();
    const map: Record<string, Course> = {};
    for (const c of MOCK_COURSES) {
      map[c.id] = c;
    }
    return map;
  }

  async getItemProgress(): Promise<ItemProgress[]> {
    const profile = await this.requireStudent();
    return this.progress.filter((p) => p.student_id === profile.id);
  }

  async getLessonsForCourseTerm(courseId: string, termId: string): Promise<Lesson[]> {
    const profile = await this.requireStudent();
    const subs = await this.getMySubscriptions();
    const terms = createSeedTerms(this.baseNowMs);
    const access = computeAccessState(profile, subs, terms, this.nowMs());

    if (!hasTermAccess(access, termId)) {
      // Per prompt §3 & C3: locked terms return 0 rows
      return [];
    }

    return MOCK_LESSONS.filter(
      (l) => l.course_id === courseId && l.term_id === termId && l.status === 'published'
    ).sort((a, b) => a.sort_order - b.sort_order);
  }

  async getLessonDetails(lessonId: string): Promise<{ lesson: Lesson | null; items: LessonItem[] }> {
    const profile = await this.requireStudent();
    const lesson = MOCK_LESSONS.find((l) => l.id === lessonId && l.status === 'published') ?? null;
    if (!lesson) {
      return { lesson: null, items: [] };
    }

    const subs = await this.getMySubscriptions();
    const terms = createSeedTerms(this.baseNowMs);
    const access = computeAccessState(profile, subs, terms, this.nowMs());
    if (!hasTermAccess(access, lesson.term_id)) {
      return { lesson: null, items: [] };
    }

    const items = MOCK_LESSON_ITEMS.filter((i) => i.lesson_id === lessonId).sort(
      (a, b) => a.sort_order - b.sort_order
    );
    return { lesson, items };
  }

  async getLessonItemsCountByCourseTerm(
    trackId: string
  ): Promise<Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }>> {
    const profile = await this.requireStudent();
    const myProgress = this.progress.filter((p) => p.student_id === profile.id);
    const completedSet = new Set(myProgress.filter((p) => p.status === 'completed').map((p) => p.item_id));

    const trackCourses = MOCK_TRACK_COURSES.filter((tc) => tc.track_id === trackId);
    const terms = createSeedTerms(this.baseNowMs);
    const result: Array<{ course_id: string; term_id: string; total_items: number; completed_items: number }> = [];

    for (const tc of trackCourses) {
      for (const term of terms) {
        const lessons = MOCK_LESSONS.filter(
          (l) => l.course_id === tc.course_id && l.term_id === term.id && l.status === 'published'
        );
        let total = 0;
        let completed = 0;
        for (const les of lessons) {
          const items = MOCK_LESSON_ITEMS.filter((i) => i.lesson_id === les.id);
          total += items.length;
          for (const item of items) {
            if (completedSet.has(item.id)) completed += 1;
          }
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
    const profile = await this.requireStudent();
    if (profile.is_blocked) throw new AppError('ACCOUNT_BLOCKED');

    const existing = this.progress.find((p) => p.student_id === profile.id && p.item_id === itemId);
    if (!existing) {
      this.progress.push({
        student_id: profile.id,
        item_id: itemId,
        status,
        completed_at: status === 'completed' ? new Date(this.nowMs()).toISOString() : null,
      });
      return;
    }

    // Progress never regresses from completed to opened
    if (existing.status === 'completed') {
      return;
    }

    existing.status = status;
    if (status === 'completed') {
      existing.completed_at = new Date(this.nowMs()).toISOString();
    }
  }

  // ---------- Quick Questions ----------

  async getQuickQuestions(itemId: string): Promise<{
    questions: QuickQuestion[];
    optionsByQuestion: Record<string, QuickQuestionOption[]>;
    previousAnswers: Record<string, QuickAnswerRecord>;
  }> {
    const profile = await this.requireStudent();
    const rawQuestions = MOCK_QUICK_QUESTIONS.filter((q) => q.item_id === itemId).sort(
      (a, b) => a.sort_order - b.sort_order
    );

    // CRITICAL SECURITY REQUIREMENT: explanation must NEVER be in questions payload
    const questions: QuickQuestion[] = rawQuestions.map((q) => ({
      id: q.id,
      item_id: q.item_id,
      prompt: q.prompt,
      sort_order: q.sort_order,
    }));

    const optionsByQuestion: Record<string, QuickQuestionOption[]> = {};
    for (const q of rawQuestions) {
      optionsByQuestion[q.id] = q.options.map((o) => ({
        id: o.id,
        question_id: o.question_id,
        text: o.text,
        sort_order: o.sort_order,
      }));
    }

    const previousAnswers: Record<string, QuickAnswerRecord> = {};
    for (const ans of this.quickAnswers.filter((a) => a.student_id === profile.id)) {
      previousAnswers[ans.question_id] = ans;
    }

    return { questions, optionsByQuestion, previousAnswers };
  }

  async answerQuickQuestion(questionId: string, optionId: string): Promise<AnswerQuickQuestionResult> {
    const profile = await this.requireStudent();
    if (profile.is_blocked) throw new AppError('ACCOUNT_BLOCKED');

    const question = MOCK_QUICK_QUESTIONS.find((q) => q.id === questionId);
    if (!question) throw new AppError('QUESTION_NOT_FOUND');

    const option = question.options.find((o) => o.id === optionId);
    if (!option) throw new AppError('OPTION_NOT_FOUND');

    const correctOption = question.options.find((o) => o.is_correct);
    const correctOptionId = correctOption ? correctOption.id : '';
    const isCorrect = option.is_correct;

    const existingAnswer = this.quickAnswers.find(
      (a) => a.student_id === profile.id && a.question_id === questionId
    );
    if (existingAnswer) {
      existingAnswer.option_id = optionId;
      existingAnswer.is_correct = isCorrect;
      existingAnswer.attempts += 1;
      existingAnswer.answered_at = new Date(this.nowMs()).toISOString();
    } else {
      this.quickAnswers.push({
        student_id: profile.id,
        question_id: questionId,
        option_id: optionId,
        is_correct: isCorrect,
        attempts: 1,
        answered_at: new Date(this.nowMs()).toISOString(),
      });
    }

    return {
      is_correct: isCorrect,
      correct_option_id: correctOptionId,
      explanation: question.explanation,
    };
  }

  // ---------- Plans & Payments ----------

  async getPlansForTrack(trackId: string): Promise<Plan[]> {
    this.checkOffline();
    return MOCK_PLANS.filter((p) => p.track_id === trackId && p.is_active);
  }

  async getPaymentRequests(): Promise<PaymentRequest[]> {
    const profile = await this.requireStudent();
    return this.paymentRequests
      .filter((r) => r.student_id === profile.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async uploadPaymentProof(proof: UploadableProof): Promise<string> {
    const profile = await this.requireStudent();
    if (proof.sizeBytes && proof.sizeBytes > 5 * 1024 * 1024) {
      throw new AppError('FILE_TOO_LARGE');
    }
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(proof.type.toLowerCase())) {
      throw new AppError('FILE_TYPE_NOT_ALLOWED');
    }
    // Path must start with <uid>/
    const uuid = `proof-${Date.now()}`;
    return `${profile.id}/${uuid}.jpg`;
  }

  async deletePaymentProof(proofPath: string): Promise<void> {
    const profile = await this.requireStudent();
    if (!proofPath.startsWith(`${profile.id}/`)) {
      throw new AppError('NOT_ALLOWED');
    }
  }

  async getPaymentProofSignedUrl(proofPath: string): Promise<string | null> {
    this.checkOffline();
    if (!proofPath) return null;
    return `https://mock-storage.local/payment-proofs/${proofPath}?token=mock-signed`;
  }

  async createPaymentRequest(input: {
    term_id: string;
    sender_phone: string;
    proof_path: string | null;
  }): Promise<PaymentRequest> {
    const profile = await this.requireStudent();
    if (profile.is_blocked) throw new AppError('ACCOUNT_BLOCKED');

    const phone = normalizeDigits(input.sender_phone);
    if (!isValidEgyptPhone(phone)) throw new AppError('INVALID_STUDENT_PHONE');

    if (input.proof_path && !input.proof_path.startsWith(`${profile.id}/`)) {
      throw new AppError('INVALID_PROOF_PATH');
    }

    // Check active subscription
    const subs = await this.getMySubscriptions();
    const activeSub = subs.find(
      (s) => s.track_id === profile.track_id && s.term_id === input.term_id && s.status === 'active'
    );
    if (activeSub) {
      throw new AppError('ALREADY_SUBSCRIBED');
    }

    // Check existing pending request for this term
    const pending = this.paymentRequests.find(
      (r) => r.student_id === profile.id && r.term_id === input.term_id && r.status === 'pending'
    );
    if (pending) {
      throw new AppError('PENDING_REQUEST_EXISTS');
    }

    const plans = await this.getPlansForTrack(profile.track_id);
    const plan = plans.find((p) => p.term_id === input.term_id);
    if (!plan) {
      throw new AppError('NO_PLAN_FOR_TRACK_TERM');
    }

    const newReq: PaymentRequest = {
      id: `pay-${Date.now()}`,
      student_id: profile.id,
      track_id: profile.track_id,
      term_id: input.term_id,
      plan_id: plan.id,
      amount_egp: plan.price_egp,
      sender_phone: phone,
      proof_path: input.proof_path,
      status: 'pending',
      reject_reason: null,
      created_at: new Date(this.nowMs()).toISOString(),
      reviewed_at: null,
    };

    this.paymentRequests.push(newReq);
    return newReq;
  }

  // ---------- Exams & Results ----------

  async getMyExams(): Promise<MyExamRow[]> {
    const profile = await this.requireStudent();
    const subs = await this.getMySubscriptions();
    const terms = createSeedTerms(this.baseNowMs);
    const access = computeAccessState(profile, subs, terms, this.nowMs());
    const now = this.nowMs();

    const result: MyExamRow[] = [];

    for (const exam of this.examDefs) {
      if (exam.track_id !== profile.track_id) continue;

      // Find matching session by student's governorate
      const session = exam.sessions.find((s) => s.governorate_id === profile.governorate_id);
      if (!session) continue;

      const startsAtMs = this.baseNowMs + session.starts_at_offset_ms;
      const endsAtMs = this.baseNowMs + session.ends_at_offset_ms;
      const lateEntryDeadlineMs = startsAtMs + exam.late_entry_minutes * 60_000;

      // Find active attempt
      const attempt = Array.from(this.attempts.values()).find(
        (a) => a.exam_id === exam.id && a.student_id === profile.id
      );

      let phase: 'upcoming' | 'open' | 'in_progress' | 'submitted' | 'missed';

      if (attempt) {
        if (attempt.status === 'submitted' || attempt.status === 'auto_submitted') {
          phase = 'submitted';
        } else {
          // Check if time expired
          if (now >= attempt.deadline_at_ms) {
            attempt.status = 'auto_submitted';
            attempt.submitted_at_ms = attempt.deadline_at_ms;
            phase = 'submitted';
          } else {
            phase = 'in_progress';
          }
        }
      } else {
        if (now < startsAtMs) {
          phase = 'upcoming';
        } else if (now >= startsAtMs && now <= lateEntryDeadlineMs) {
          phase = 'open';
        } else {
          phase = 'missed';
        }
      }

      const hasAccess = hasTermAccess(access, exam.term_id);

      result.push({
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
        has_access: hasAccess,
        attempt_id: attempt ? attempt.id : null,
        result_visible: exam.results_approved && now > endsAtMs,
        server_now: new Date(now).toISOString(),
      });
    }

    return result;
  }

  async startAttempt(examId: string): Promise<string> {
    const profile = await this.requireStudent();
    if (profile.is_blocked) throw new AppError('ACCOUNT_BLOCKED');

    const subs = await this.getMySubscriptions();
    const terms = createSeedTerms(this.baseNowMs);
    const access = computeAccessState(profile, subs, terms, this.nowMs());

    const exam = this.examDefs.find((e) => e.id === examId);
    if (!exam) throw new AppError('EXAM_NOT_AVAILABLE');

    if (!hasTermAccess(access, exam.term_id)) {
      throw new AppError('NO_ACTIVE_SUBSCRIPTION');
    }

    const session = exam.sessions.find((s) => s.governorate_id === profile.governorate_id);
    if (!session) {
      throw new AppError('NOT_IN_AUDIENCE');
    }

    const now = this.nowMs();
    const startsAtMs = this.baseNowMs + session.starts_at_offset_ms;
    const endsAtMs = this.baseNowMs + session.ends_at_offset_ms;
    const lateEntryDeadlineMs = startsAtMs + exam.late_entry_minutes * 60_000;

    // Check existing attempt
    const existing = Array.from(this.attempts.values()).find(
      (a) => a.exam_id === examId && a.student_id === profile.id
    );
    if (existing) {
      if (existing.status === 'submitted' || existing.status === 'auto_submitted') {
        throw new AppError('ALREADY_SUBMITTED');
      }
      return existing.id;
    }

    if (now < startsAtMs) {
      throw new AppError('NOT_STARTED');
    }
    if (now > lateEntryDeadlineMs) {
      throw new AppError('ENTRY_CLOSED');
    }

    const attemptDurationMs = exam.duration_minutes * 60_000;
    // Late entry gets remaining session time only if session ends sooner
    const deadlineMs = Math.min(now + attemptDurationMs, endsAtMs);

    const attemptId = `att-${Date.now()}`;
    const questionOrder = deterministicShuffle(
      exam.questions.map((q) => q.id),
      attemptId
    );
    // Sort essay to be last per requirement §11.1
    questionOrder.sort((a, b) => {
      const qA = exam.questions.find((q) => q.id === a)!;
      const qB = exam.questions.find((q) => q.id === b)!;
      if (qA.type === 'essay' && qB.type !== 'essay') return 1;
      if (qA.type !== 'essay' && qB.type === 'essay') return -1;
      return 0;
    });

    const optionOrder: Record<string, string[]> = {};
    for (const q of exam.questions) {
      if (q.type === 'mcq') {
        optionOrder[q.id] = deterministicShuffle(
          q.options.map((o) => o.id),
          `${attemptId}-${q.id}`
        );
      }
    }

    this.attempts.set(attemptId, {
      id: attemptId,
      exam_id: exam.id,
      session_id: session.id,
      student_id: profile.id,
      status: 'in_progress',
      started_at_ms: now,
      deadline_at_ms: deadlineMs,
      last_heartbeat_ms: now,
      submitted_at_ms: null,
      question_order: questionOrder,
      option_order: optionOrder,
      answers: {},
    });

    return attemptId;
  }

  async getAttemptPaper(attemptId: string): Promise<AttemptPaper> {
    const profile = await this.requireStudent();
    const attempt = this.attempts.get(attemptId);
    if (!attempt || attempt.student_id !== profile.id) {
      throw new AppError('ATTEMPT_NOT_FOUND');
    }

    if (attempt.status === 'submitted' || attempt.status === 'auto_submitted') {
      throw new AppError('ATTEMPT_CLOSED');
    }

    const now = this.nowMs();
    if (now >= attempt.deadline_at_ms) {
      attempt.status = 'auto_submitted';
      attempt.submitted_at_ms = attempt.deadline_at_ms;
      throw new AppError('TIME_UP');
    }

    const exam = this.examDefs.find((e) => e.id === attempt.exam_id)!;
    const remainingSeconds = Math.max(0, Math.floor((attempt.deadline_at_ms - now) / 1000));

    const questions: AttemptPaperQuestion[] = [];
    let position = 1;

    for (const qId of attempt.question_order) {
      const qDef = exam.questions.find((q) => q.id === qId)!;
      let options: Array<{ id: string; text_html: string }> = [];

      if (qDef.type === 'mcq') {
        const order = attempt.option_order[qDef.id] ?? qDef.options.map((o) => o.id);
        const map = new Map(qDef.options.map((o) => [o.id, o]));
        for (const oId of order) {
          const opt = map.get(oId);
          if (opt) {
            options.push({ id: opt.id, text_html: opt.text_html });
          }
        }
      }

      const currentAnswer = attempt.answers[qDef.id] ?? { option_id: null, text: null };

      questions.push({
        id: qDef.id,
        position,
        type: qDef.type,
        prompt_html: qDef.prompt_html,
        points: qDef.points,
        options,
        answer: currentAnswer,
      });
      position += 1;
    }

    return {
      attempt: {
        id: attempt.id,
        status: attempt.status,
        deadline_at: new Date(attempt.deadline_at_ms).toISOString(),
        server_now: new Date(now).toISOString(),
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
    const profile = await this.requireStudent();
    const attempt = this.attempts.get(input.attempt_id);
    if (!attempt || attempt.student_id !== profile.id) {
      throw new AppError('ATTEMPT_NOT_FOUND');
    }

    if (attempt.status !== 'in_progress') {
      throw new AppError('ATTEMPT_CLOSED');
    }

    const now = this.nowMs();
    if (now >= attempt.deadline_at_ms) {
      attempt.status = 'auto_submitted';
      attempt.submitted_at_ms = attempt.deadline_at_ms;
      throw new AppError('TIME_UP');
    }

    const exam = this.examDefs.find((e) => e.id === attempt.exam_id)!;
    const qDef = exam.questions.find((q) => q.id === input.question_id);
    if (!qDef) throw new AppError('QUESTION_NOT_FOUND');

    if (qDef.type === 'mcq') {
      if (input.text !== null && input.text !== '') {
        throw new AppError('INVALID_ANSWER');
      }
      if (input.option_id !== null) {
        const optExists = qDef.options.some((o) => o.id === input.option_id);
        if (!optExists) throw new AppError('OPTION_NOT_FOUND');
      }
    }

    attempt.answers[input.question_id] = {
      option_id: input.option_id,
      text: input.text,
    };
    attempt.last_heartbeat_ms = now;
  }

  async attemptHeartbeat(attemptId: string): Promise<AttemptHeartbeatResult> {
    const profile = await this.requireStudent();
    const attempt = this.attempts.get(attemptId);
    if (!attempt || attempt.student_id !== profile.id) {
      throw new AppError('ATTEMPT_NOT_FOUND');
    }

    const now = this.nowMs();
    if (attempt.status === 'in_progress' && now >= attempt.deadline_at_ms) {
      attempt.status = 'auto_submitted';
      attempt.submitted_at_ms = attempt.deadline_at_ms;
    }

    attempt.last_heartbeat_ms = now;
    const remainingSeconds = Math.max(0, Math.floor((attempt.deadline_at_ms - now) / 1000));

    return {
      status: attempt.status,
      server_now: new Date(now).toISOString(),
      remaining_seconds: remainingSeconds,
    };
  }

  async submitAttempt(attemptId: string): Promise<'submitted' | 'auto_submitted'> {
    const profile = await this.requireStudent();
    const attempt = this.attempts.get(attemptId);
    if (!attempt || attempt.student_id !== profile.id) {
      throw new AppError('ATTEMPT_NOT_FOUND');
    }

    if (attempt.status === 'submitted' || attempt.status === 'auto_submitted') {
      return attempt.status;
    }

    const now = this.nowMs();
    const status = now >= attempt.deadline_at_ms ? 'auto_submitted' : 'submitted';
    attempt.status = status;
    attempt.submitted_at_ms = now;

    return status;
  }

  async getMyResults(): Promise<ExamResultRow[]> {
    const profile = await this.requireStudent();
    const now = this.nowMs();
    const rows: ExamResultRow[] = [];

    for (const exam of this.examDefs) {
      if (!exam.results_approved) continue;

      // Ensure all sessions ended
      const allSessionsEnded = exam.sessions.every(
        (s) => now > this.baseNowMs + s.ends_at_offset_ms
      );
      if (!allSessionsEnded) continue;

      const attempt = Array.from(this.attempts.values()).find(
        (a) => a.exam_id === exam.id && a.student_id === profile.id
      );
      if (!attempt || (attempt.status !== 'submitted' && attempt.status !== 'auto_submitted')) {
        continue;
      }

      // Compute MCQ score
      let mcqScore = 0;
      let totalMax = 0;
      for (const q of exam.questions) {
        totalMax += q.points;
        if (q.type === 'mcq') {
          const ans = attempt.answers[q.id];
          if (ans && ans.option_id === q.correct_option_id) {
            mcqScore += q.points;
          }
        }
      }

      // Simulated essay score (4 / 5)
      const essayScore = 4;
      const totalScore = mcqScore + essayScore;

      rows.push({
        exam_id: exam.id,
        exam_title: exam.title,
        course_id: exam.course_id,
        term_id: exam.term_id,
        mcq_score: mcqScore,
        essay_score: essayScore,
        total_score: totalScore,
        max_score: totalMax,
        submitted_at: new Date(attempt.submitted_at_ms ?? now).toISOString(),
      });
    }

    return rows;
  }

  // ---------- Notifications & Year-End Report ----------

  async getNotifications(page: number, pageSize = 20): Promise<PaginatedNotifications> {
    const profile = await this.requireStudent();
    const myNotifs = this.notifications.filter((n) => n.user_id === profile.id);
    const total = myNotifs.length;
    const unreadCount = myNotifs.filter((n) => n.read_at === null).length;

    const offset = Math.max(0, (page - 1) * pageSize);
    const items = myNotifs.slice(offset, offset + pageSize);

    return { items, total, unreadCount };
  }

  async getUnreadNotificationsCount(): Promise<number> {
    const profile = await this.requireStudent();
    return this.notifications.filter((n) => n.user_id === profile.id && n.read_at === null).length;
  }

  async markNotificationRead(notificationId: string): Promise<void> {
    const profile = await this.requireStudent();
    const notif = this.notifications.find((n) => n.id === notificationId && n.user_id === profile.id);
    if (notif && !notif.read_at) {
      notif.read_at = new Date(this.nowMs()).toISOString();
    }
  }

  async markAllNotificationsRead(): Promise<void> {
    const profile = await this.requireStudent();
    const nowIso = new Date(this.nowMs()).toISOString();
    for (const n of this.notifications) {
      if (n.user_id === profile.id && !n.read_at) {
        n.read_at = nowIso;
      }
    }
  }

  async getYearEndReports(): Promise<YearEndReport[]> {
    const profile = await this.requireStudent();
    return MOCK_YEAR_END_REPORTS.filter((r) => r.student_id === profile.id);
  }

  async getReportUrl(_pdfPath: string): Promise<string> {
    // Gap 5: year-end bucket undefined -> NOT_WIRED
    throw new AppError('NOT_WIRED');
  }
}
