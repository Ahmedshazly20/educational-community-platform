import test from 'node:test';
import assert from 'node:assert/strict';
import { MockAdminApi } from './mockAdapter';
import { AppError } from '../../lib/errors';

test('MockAdminApi enforces role permissions, MFA, and LAST_ADMIN protection', async () => {
  const api = new MockAdminApi();

  // Grader cannot approve grading or read students
  await api.signIn('grader@thanawya.edu.eg', 'pass');
  await assert.rejects(() => api.approveGrading('exam-2'), (e: unknown) => e instanceof AppError && e.code === 'NOT_ALLOWED');
  await assert.rejects(() => api.getStudents({}), (e: unknown) => e instanceof AppError && e.code === 'NOT_ALLOWED');

  // Admin requires MFA
  await api.signIn('admin@thanawya.edu.eg', 'pass');
  await assert.rejects(() => api.getDashboardSummary(), (e: unknown) => e instanceof AppError && e.code === 'NOT_ALLOWED');
  await api.verifyMfa('123456');

  // Cannot remove admin role from last admin
  await assert.rejects(
    () => api.updateStaffRoles('staff-admin', ['content']),
    (e: unknown) => e instanceof AppError && e.code === 'LAST_ADMIN'
  );
});

test('MockAdminApi enforces lesson publishing, link domains, and student access rules', async () => {
  const api = new MockAdminApi();
  await api.signIn('content@thanawya.edu.eg', 'pass');

  // Empty lesson cannot publish
  const lesson = await api.createLesson({
    course_id: 'course-phys',
    term_id: 'term-1',
    title: 'درس اختباري',
    summary: null,
  });
  await assert.rejects(
    () => api.setLessonStatus(lesson.id, 'published'),
    (e: unknown) => e instanceof AppError && e.code === 'LESSON_HAS_NO_ITEMS'
  );

  // HTTP link rejected
  await assert.rejects(
    () =>
      api.createLessonItem({
        lesson_id: lesson.id,
        item_type: 'link',
        title: 'رابط غير آمن',
        url: 'http://youtube.com/watch?v=1',
      }),
    (e: unknown) => e instanceof AppError && e.code === 'LINK_MUST_BE_HTTPS'
  );

  // Disallowed lookalike domain rejected
  await assert.rejects(
    () =>
      api.createLessonItem({
        lesson_id: lesson.id,
        item_type: 'link',
        title: 'رابط مزيف',
        url: 'https://youtube.com.evil.com/watch?v=1',
      }),
    (e: unknown) => e instanceof AppError && e.code === 'LINK_DOMAIN_NOT_ALLOWED'
  );

  // Valid YouTube link sets android_only=true and allows publish
  const ytItem = await api.createLessonItem({
    lesson_id: lesson.id,
    item_type: 'link',
    title: 'فيديو شرح',
    url: 'https://youtube.com/watch?v=valid',
  });
  assert.equal(ytItem.android_only, true);
  assert.equal(ytItem.link_kind, 'video');

  const pub = await api.setLessonStatus(lesson.id, 'published');
  assert.equal(pub.status, 'published');

  // Student 5 has expired trial -> no access, Student 1 has active subscription -> access
  assert.equal(await api.checkStudentAccessMock('stu-5', 'term-1'), false);
  assert.equal(await api.checkStudentAccessMock('stu-1', 'term-1'), true);
});

test('MockAdminApi enforces full grading lifecycle: export -> import -> admin approve -> adjust', async () => {
  const api = new MockAdminApi();

  // Grader exports and imports anonymous batch
  await api.signIn('grader@thanawya.edu.eg', 'pass');
  const { batch, rows } = await api.exportGrading('exam-2');
  assert.equal(rows.length, 2);
  assert.equal('student_name' in (rows[0] ?? {}), false);

  // Unfinished exam cannot be exported
  await assert.rejects(
    () => api.exportGrading('exam-1'),
    (e: unknown) => e instanceof AppError && e.code === 'SESSIONS_NOT_ENDED'
  );

  // Admin cannot approve while answers are ungraded
  await api.signIn('admin@thanawya.edu.eg', 'pass');
  await api.verifyMfa('123456');
  await assert.rejects(
    () => api.approveGrading('exam-2'),
    (e: unknown) => e instanceof AppError && e.code === 'UNGRADED_ANSWERS'
  );

  // Grader imports scores
  await api.signIn('grader@thanawya.edu.eg', 'pass');
  await api.importGrades(
    batch.id,
    rows.map((r) => ({ answer_code: r.answer_code, question_position: r.question_position, score: 4 })),
    true
  );

  // Admin approves grading
  await api.signIn('admin@thanawya.edu.eg', 'pass');
  await api.verifyMfa('123456');
  await api.approveGrading('exam-2');

  const results = await api.getExamResults('exam-2');
  assert.equal(results.length, 2);
  assert.equal(results[0]?.ai_graded, true);

  // Adjust one essay grade and verify recompute
  const answers = await api.listEssayAnswersAdmin('exam-2');
  const target = answers[0];
  assert.ok(target);
  await api.adjustEssayGrade(target.answer_id, 5, 'مراجعة يدوية للإجابة');
  const updatedResults = await api.getExamResults('exam-2');
  const updatedStuRes = updatedResults.find((r) => r.student_id === target.student_id);
  assert.equal(updatedStuRes?.essay_score, 5);
});

test('U1-U4: Units CRUD, batched reorder, course/term matching (UNIT_MISMATCH), delete FK guard, and unitless lessons', async () => {
  const api = new MockAdminApi();
  await api.signIn('content@thanawya.edu.eg', 'pass');

  // Seed has 2 units in course-phys + term-1 and 1 unitless lesson in course-phys + term-1
  const initialUnits = await api.getUnits('course-phys', 'term-1');
  assert.equal(initialUnits.length, 2);
  assert.equal(initialUnits[0]?.sort_order, 1);
  assert.equal(initialUnits[1]?.sort_order, 2);

  const initialLessons = await api.getLessons({ courseId: 'course-phys', termId: 'term-1' });
  assert.ok(initialLessons.items.some((l) => l.unit_id === 'unit-1'));
  assert.ok(initialLessons.items.some((l) => l.unit_id === null));

  // U1: Create, rename, and batched reorder
  const createdUnit = await api.createUnit({
    course_id: 'course-phys',
    term_id: 'term-1',
    title: 'الوحدة الثالثة: الحث الكهرومغناطيسي',
  });
  assert.equal(createdUnit.sort_order, 3);
  const renamed = await api.updateUnit(createdUnit.id, { title: 'الوحدة الثالثة (معدّلة)' });
  assert.equal(renamed.title, 'الوحدة الثالثة (معدّلة)');

  await api.reorderUnits([
    { id: createdUnit.id, course_id: 'course-phys', term_id: 'term-1', title: renamed.title, sort_order: 1 },
    { id: initialUnits[0]!.id, course_id: 'course-phys', term_id: 'term-1', title: initialUnits[0]!.title, sort_order: 2 },
    { id: initialUnits[1]!.id, course_id: 'course-phys', term_id: 'term-1', title: initialUnits[1]!.title, sort_order: 3 },
  ]);
  const reordered = await api.getUnits('course-phys', 'term-1');
  assert.equal(reordered[0]?.id, createdUnit.id);
  assert.equal(reordered[0]?.sort_order, 1);

  // U2: Assigning unit from another course or term fails UNIT_MISMATCH
  await assert.rejects(
    () =>
      api.createLesson({
        course_id: 'course-ar',
        term_id: 'term-1',
        unit_id: createdUnit.id,
        title: 'درس خطأ',
        summary: null,
      }),
    (e: unknown) => e instanceof AppError && e.code === 'UNIT_MISMATCH'
  );
  await assert.rejects(
    () =>
      api.createLesson({
        course_id: 'course-phys',
        term_id: 'term-2',
        unit_id: createdUnit.id,
        title: 'درس بترم مختلف',
        summary: null,
      }),
    (e: unknown) => e instanceof AppError && e.code === 'UNIT_MISMATCH'
  );

  // U3 & U4: Create lesson in createdUnit -> delete blocked (UNIT_HAS_LESSONS) -> move to unitless -> delete succeeds
  const lessonInUnit = await api.createLesson({
    course_id: 'course-phys',
    term_id: 'term-1',
    unit_id: createdUnit.id,
    title: 'درس داخل الوحدة الثالثة',
    summary: null,
  });
  assert.equal(lessonInUnit.unit_id, createdUnit.id);

  await assert.rejects(
    () => api.deleteUnit(createdUnit.id),
    (e: unknown) => e instanceof AppError && e.code === 'UNIT_HAS_LESSONS'
  );

  const movedOut = await api.moveLessonToUnit(lessonInUnit.id, null);
  assert.equal(movedOut.unit_id, null);

  await api.deleteUnit(createdUnit.id);
  const afterDelete = await api.getUnits('course-phys', 'term-1');
  assert.equal(afterDelete.some((u) => u.id === createdUnit.id), false);

  // Unitless lessons remain valid and fetchable
  const lessonsAfter = await api.getLessons({ courseId: 'course-phys', termId: 'term-1' });
  assert.ok(lessonsAfter.items.some((l) => l.id === lessonInUnit.id && l.unit_id === null));
});

test('G1-G6: In-app grading anonymity, session checks, validation, progress gating, re-grading, and approval lock', async () => {
  const api = new MockAdminApi();

  // G1: SESSIONS_NOT_ENDED for unfinished exam-1
  await api.signIn('grader@thanawya.edu.eg', 'pass');
  await assert.rejects(
    () => api.listEssaysForGrading('exam-1'),
    (e: unknown) => e instanceof AppError && e.code === 'SESSIONS_NOT_ENDED'
  );

  // G1: list_essays_for_grading exposes ONLY answer_code (no student names or student IDs)
  const essays = await api.listEssaysForGrading('exam-2', false);
  assert.equal(essays.length, 2);
  for (const row of essays) {
    assert.ok(row.answer_code.startsWith('CHEM-'));
    assert.equal('student_name' in row, false);
    assert.equal('student_id' in row, false);
  }

  // Initial progress: 0 graded of 2
  let progress = await api.getGradingProgress('exam-2');
  assert.deepEqual(progress, { total_essays: 2, graded: 0, ungraded: 2 });

  // G2: Bounds checks (negative / > max_points)
  const first = essays[0]!;
  const second = essays[1]!;
  await assert.rejects(
    () => api.gradeEssay(first.answer_id, -0.5),
    (e: unknown) => e instanceof AppError && e.code === 'INVALID_SCORE'
  );
  await assert.rejects(
    () => api.gradeEssay(first.answer_id, first.max_points + 0.5),
    (e: unknown) => e instanceof AppError && e.code === 'SCORE_ABOVE_MAX'
  );

  // G3: Grade 1st essay + re-grade before approval without requiring reason
  await api.gradeEssay(first.answer_id, 3.5);
  await api.gradeEssay(first.answer_id, 4);
  progress = await api.getGradingProgress('exam-2');
  assert.deepEqual(progress, { total_essays: 2, graded: 1, ungraded: 1 });

  const ungradedOnly = await api.listEssaysForGrading('exam-2', true);
  assert.equal(ungradedOnly.length, 1);
  assert.equal(ungradedOnly[0]?.answer_id, second.answer_id);

  // G4: Grader cannot approve; Admin cannot approve until ungraded === 0
  await assert.rejects(
    () => api.approveGrading('exam-2'),
    (e: unknown) => e instanceof AppError && e.code === 'NOT_ALLOWED'
  );

  await api.signIn('admin@thanawya.edu.eg', 'pass');
  await api.verifyMfa('123456');
  await assert.rejects(
    () => api.approveGrading('exam-2'),
    (e: unknown) => e instanceof AppError && e.code === 'UNGRADED_ANSWERS'
  );

  // Finish grading 2nd essay and approve
  await api.signIn('grader@thanawya.edu.eg', 'pass');
  await api.gradeEssay(second.answer_id, 5);
  progress = await api.getGradingProgress('exam-2');
  assert.deepEqual(progress, { total_essays: 2, graded: 2, ungraded: 0 });

  await api.signIn('admin@thanawya.edu.eg', 'pass');
  await api.verifyMfa('123456');
  await api.approveGrading('exam-2');

  // G5 & G6: Post-approval grade_essay rejects ALREADY_APPROVED; only adjustEssayGrade works (with reason)
  await assert.rejects(
    () => api.gradeEssay(first.answer_id, 2),
    (e: unknown) => e instanceof AppError && e.code === 'ALREADY_APPROVED'
  );

  await api.adjustEssayGrade(first.answer_id, 4.5, 'مراجعة بعد الاعتماد');
  const results = await api.getExamResults('exam-2');
  assert.equal(results.length, 2);
});
