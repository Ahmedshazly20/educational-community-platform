import { MockStudentApi } from '../../src/api/mock/mock-adapter';
import { MemoryStorage } from '../../src/lib/storage';
import { AppError } from '../../src/lib/errors';

describe('MockStudentApi Comprehensive Flow', () => {
  let api: MockStudentApi;
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    api = new MockStudentApi(storage, 1700000000000);
  });

  it('B1: allows valid sign-up and creates active trial profile', async () => {
    const profile = await api.signUp({
      full_name: 'طالب جديد مصري',
      phone: '01099887766',
      password: 'Password123',
      governorate_id: 'gov-cairo',
      administration_id: 'adm-nasr',
      track_id: 'track-sci',
      guardian_phone: null,
      device_id: 'dev-brand-new',
    });

    expect(profile.full_name).toBe('طالب جديد مصري');
    expect(profile.phone).toBe('01099887766');

    const ctx = await api.getSessionContext();
    expect(ctx.profile?.id).toBe(profile.id);
  });

  it('B6: repeat device or phone signup creates an already-expired trial profile', async () => {
    const repeatProfile = await api.signUp({
      full_name: 'طالب مكرر',
      phone: '01012345670',
      password: 'Password123',
      governorate_id: 'gov-cairo',
      administration_id: '',
      track_id: 'track-sci',
      guardian_phone: null,
      device_id: 'dev-s1', // repeat device
    });

    const trialEndMs = new Date(repeatProfile.trial_ends_at).getTime();
    expect(trialEndMs).toBeLessThanOrEqual(api.nowMs());
  });

  it('B8 & B9: signs in student, rejects staff account with NOT_A_STUDENT', async () => {
    const s1 = await api.signIn('01011111111', 'Password123', 'dev-s1');
    expect(s1.id).toBe('student-s1');

    try {
      await api.signIn('01099999999', 'Staff1234', 'dev-staff');
      fail('Should have thrown');
    } catch (err: any) {
      expect(err).toBeInstanceOf(AppError);
      expect(err.code).toBe('NOT_A_STUDENT');
      expect(err.message).toBe('هذا الحساب غير مخصص للطلاب.');
    }
  });

  it('B10: single session - session replacement detected', async () => {
    await api.signIn('01011111111', 'Password123', 'dev-mobile-1');
    expect(await api.isSessionCurrent()).toBe(true);

    // Another device logs in
    api.replaceSession('student-s1', 'dev-mobile-2');

    expect(await api.isSessionCurrent()).toBe(false);

    try {
      await api.updateProfile({ full_name: 'test', guardian_phone: null });
      fail('Should have thrown');
    } catch (err: any) {
      expect(err).toBeInstanceOf(AppError);
      expect(err.code).toBe('SESSION_REPLACED');
    }
  });

  it('G1 - G16: complete high-stakes exam lifecycle in mock', async () => {
    await api.signIn('01011111111', 'Password123', 'dev-s1');

    const myExams = await api.getMyExams();
    expect(myExams.length).toBe(1);
    expect(myExams[0].phase).toBe('open');
    expect(myExams[0].session_name).toContain('جلسة الجيزة');

    // Start attempt
    const attemptId = await api.startAttempt(myExams[0].exam_id);
    expect(attemptId).toBeTruthy();

    // Paper questions: 2 MCQ, 1 Essay (essay last per requirement)
    const paper = await api.getAttemptPaper(attemptId);
    expect(paper.questions.length).toBe(3);
    expect(paper.questions[2].type).toBe('essay');

    // Security check: no correct option or explanation in paper JSON
    expect((paper.questions[0] as any).correct_option_id).toBeUndefined();
    expect((paper.questions[0] as any).explanation).toBeUndefined();

    // Save MCQ answer
    await api.saveAnswer({
      attempt_id: attemptId,
      question_id: paper.questions[0].id,
      option_id: paper.questions[0].options[0].id,
      text: null,
    });

    // Save Essay answer
    await api.saveAnswer({
      attempt_id: attemptId,
      question_id: paper.questions[2].id,
      option_id: null,
      text: 'إجابة مقالية نموذجية',
    });

    // Heartbeat
    const hb = await api.attemptHeartbeat(attemptId);
    expect(hb.status).toBe('in_progress');
    expect(hb.remaining_seconds).toBeGreaterThan(0);

    // Submit attempt
    const submitStatus = await api.submitAttempt(attemptId);
    expect(submitStatus).toBe('submitted');

    // Reopening paper throws ATTEMPT_CLOSED
    try {
      await api.getAttemptPaper(attemptId);
      fail('Should have thrown');
    } catch (err: any) {
      expect(err).toBeInstanceOf(AppError);
      expect(err.code).toBe('ATTEMPT_CLOSED');
    }

    // Results not visible before admin approval
    const resultsBeforeApproval = await api.getMyResults();
    expect(resultsBeforeApproval.length).toBe(0);

    // Admin approves results and sessions end
    api.setExamResultsApproved(myExams[0].exam_id, true);
    api.advanceClock(5 * 3600_000); // advance past all sessions

    const resultsAfter = await api.getMyResults();
    expect(resultsAfter.length).toBe(1);
    expect(resultsAfter[0].exam_title).toBe('امتحان الفيزياء المركزي — الفصل الأول');
    expect(resultsAfter[0].total_score).toBeGreaterThan(0);
  });
});
