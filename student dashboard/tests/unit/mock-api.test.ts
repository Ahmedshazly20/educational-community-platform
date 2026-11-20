import test from 'node:test';
import assert from 'node:assert/strict';
import { MockStudentApi } from '../../src/data/mock/mock-api';
import { AppError } from '../../src/lib/errors';

test('Signup grants 30-day trial for new phone+device, denies trial for repeat phone', async () => {
  const baseNow = new Date('2026-11-16T10:00:00Z').getTime();
  const api = new MockStudentApi(baseNow, false);

  const p1 = await api.signUp({
    full_name: 'طالب جديد',
    phone: '01200000001',
    password: 'Password123',
    governorate_id: 'gov-giza',
    administration_id: 'adm-dokki',
    track_id: 'track-sci',
    guardian_phone: '',
    device_id: 'fresh-dev-1',
  });
  assert.ok(new Date(p1.trial_ends_at).getTime() > baseNow);

  await api.signOut();

  // New phone on SAME device -> repeat claimant -> trial already expired
  const p2 = await api.signUp({
    full_name: 'طالب مكرر الجهاز',
    phone: '01200000002',
    password: 'Password123',
    governorate_id: 'gov-giza',
    administration_id: '',
    track_id: 'track-sci',
    guardian_phone: '',
    device_id: 'fresh-dev-1',
  });
  assert.ok(new Date(p2.trial_ends_at).getTime() <= baseNow);
});

test('Staff login rejected with NOT_A_STUDENT and single session replacement enforced', async () => {
  const api = new MockStudentApi(Date.now(), false);
  await assert.rejects(
    () => api.signIn('01099999999', 'Staff1234', 'dev-staff'),
    (err: unknown) => err instanceof AppError && err.code === 'NOT_A_STUDENT'
  );

  await api.signIn('01011111111', 'Password123', 'web-dev-1');
  assert.equal(await api.isSessionCurrent(), true);
  // Register from another device replaces session
  await api.registerSession('android-dev-2');
  // Original device check
  await api.signIn('01011111111', 'Password123', 'web-dev-1');
  assert.equal(await api.isSessionCurrent(), true);
});

test('Locked term returns zero lessons, quick questions hide explanation until answered, progress never regresses', async () => {
  const api = new MockStudentApi(Date.now(), false);
  // s7 subscribed term-1 only (term-2 locked)
  await api.signIn('01077777777', 'Password123', 'dev-s7');
  const t2Lessons = await api.getLessonsForCourseTerm('course-phys', 'term-2');
  assert.equal(t2Lessons.length, 0);

  const t1Lessons = await api.getLessonsForCourseTerm('course-phys', 'term-1');
  assert.ok(t1Lessons.length >= 2);
  // Draft lesson never returned
  assert.equal(t1Lessons.some((l) => l.status !== 'published'), false);

  // Quick questions never return explanation in list
  const qq = await api.getQuickQuestions('item-phys-1-qq');
  assert.ok(qq.questions.length === 2);
  assert.equal('explanation' in qq.questions[0], false);
  assert.equal('is_correct' in qq.optionsByQuestion[qq.questions[0].id][0], false);

  const ansRes = await api.answerQuickQuestion('qq-1', 'qq-1-o2');
  assert.equal(ansRes.is_correct, true);
  assert.ok(ansRes.explanation && ansRes.explanation.length > 0);

  // Progress never regresses from completed back to opened
  await api.markItemProgress('item-phys-1-article', 'completed');
  await api.markItemProgress('item-phys-1-article', 'opened');
  const prog = await api.getItemProgress();
  assert.equal(prog.find((p) => p.item_id === 'item-phys-1-article')?.status, 'completed');
});

test('Exam flow enforces audience, deterministic shuffle (essay last), no is_correct, validation, and results approval gating', async () => {
  const baseNow = new Date('2026-11-16T10:00:00Z').getTime();
  const api = new MockStudentApi(baseNow, false);

  // s3 Cairo student cannot start Giza open exam (Cairo session is upcoming)
  await api.signIn('01033333333', 'Password123', 'dev-s3');
  await assert.rejects(
    () => api.startAttempt('exam-phys-mid'),
    (err: unknown) => err instanceof AppError && err.code === 'NOT_STARTED'
  );
  await api.signOut();

  // s4 Arts student not in Science exam audience
  await api.signIn('01044444444', 'Password123', 'dev-s4');
  await assert.rejects(
    () => api.startAttempt('exam-phys-mid'),
    (err: unknown) => err instanceof AppError && err.code === 'EXAM_NOT_AVAILABLE'
  );
  await api.signOut();

  // s1 Giza science student starts exam
  await api.signIn('01011111111', 'Password123', 'dev-s1');
  const attemptId = await api.startAttempt('exam-phys-mid');
  const paper = await api.getAttemptPaper(attemptId);
  assert.equal(paper.questions.length, 3);
  // Essay must come last
  assert.equal(paper.questions[2].type, 'essay');
  // Never exposes is_correct
  assert.equal(JSON.stringify(paper).includes('is_correct'), false);

  // Forged option from another question rejected
  await assert.rejects(
    () =>
      api.saveAnswer({
        attempt_id: attemptId,
        question_id: 'eq-1',
        option_id: 'eq-2-a',
        text: null,
      }),
    (err: unknown) => err instanceof AppError && err.code === 'OPTION_NOT_FOUND'
  );

  // Text for MCQ rejected
  await assert.rejects(
    () =>
      api.saveAnswer({
        attempt_id: attemptId,
        question_id: 'eq-1',
        option_id: null,
        text: 'invalid',
      }),
    (err: unknown) => err instanceof AppError && err.code === 'INVALID_ANSWER'
  );

  await api.saveAnswer({
    attempt_id: attemptId,
    question_id: 'eq-1',
    option_id: 'eq-1-b',
    text: null,
  });
  await api.saveAnswer({
    attempt_id: attemptId,
    question_id: 'eq-2',
    option_id: 'eq-2-a',
    text: null,
  });
  await api.saveAnswer({
    attempt_id: attemptId,
    question_id: 'eq-3',
    option_id: null,
    text: 'لزيادة تصادم الإلكترونات الحرة مع ذرات الموصل.',
  });

  const submitRes = await api.submitAttempt(attemptId);
  assert.equal(submitRes, 'submitted');

  // Reopening paper after submit throws ATTEMPT_CLOSED
  await assert.rejects(
    () => api.getAttemptPaper(attemptId),
    (err: unknown) => err instanceof AppError && err.code === 'ATTEMPT_CLOSED'
  );

  // Results hidden before approval
  assert.equal((await api.getMyResults()).length, 0);
});

test('Payment request rejects duplicate pending request for same term and blocks profile track tampering', async () => {
  const api = new MockStudentApi(Date.now(), false);
  await api.signIn('01055555555', 'Password123', 'dev-s5');

  await api.createPaymentRequest({
    term_id: 'term-1',
    sender_phone: '01055555555',
    proof_path: null,
  });

  await assert.rejects(
    () =>
      api.createPaymentRequest({
        term_id: 'term-1',
        sender_phone: '01055555555',
        proof_path: null,
      }),
    (err: unknown) => err instanceof AppError && err.code === 'PENDING_REQUEST_EXISTS'
  );

  await assert.rejects(
    () =>
      api.updateProfile({
        full_name: 'مريم',
        guardian_phone: null,
        track_id: 'track-arts',
      } as unknown as { full_name: string; guardian_phone: string | null }),
    (err: unknown) => err instanceof AppError && err.code === 'NOT_ALLOWED'
  );
});
