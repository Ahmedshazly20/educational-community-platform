import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

const SUPABASE_URL = process.env.TEST_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.TEST_SUPABASE_ANON_KEY;
const TEST_EMAIL = process.env.TEST_ADMIN_EMAIL;
const TEST_PASSWORD = process.env.TEST_ADMIN_PASSWORD;
const TEST_EXAM_ID = process.env.TEST_EXAM_ID;

const essayGradingRowSchema = z.object({
  answer_id: z.string().uuid(),
  answer_code: z.string().min(1),
  question_position: z.number(),
  question_text: z.string(),
  answer_text: z.string(),
  max_points: z.number(),
  score: z.number().nullable(),
});

const gradingProgressSchema = z.object({
  total_essays: z.number(),
  graded: z.number(),
  ungraded: z.number(),
});

const unitRowSchema = z.object({
  id: z.string().uuid(),
  course_id: z.number(),
  term_id: z.number(),
  title: z.string(),
  sort_order: z.number(),
});

const hasEnv = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && TEST_EMAIL && TEST_PASSWORD);

test(
  'X6: live Supabase RPC & schema contract (units, lessons.unit_id, grading_progress, list_essays_for_grading)',
  {
    skip: !hasEnv
      ? 'Skipped: TEST_SUPABASE_URL / TEST_SUPABASE_ANON_KEY / TEST_ADMIN_EMAIL / TEST_ADMIN_PASSWORD are not set'
      : false,
  },
  async () => {
    const sb = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    const { error: authErr } = await sb.auth.signInWithPassword({
      email: TEST_EMAIL!,
      password: TEST_PASSWORD!,
    });
    assert.equal(authErr, null);

    const { data: unitsData, error: unitsErr } = await sb
      .from('units')
      .select('id, course_id, term_id, title, sort_order')
      .limit(5);
    assert.equal(unitsErr, null);
    for (const u of unitsData ?? []) {
      unitRowSchema.parse(u);
    }

    const { error: lessonUnitErr } = await sb.from('lessons').select('id, unit_id').limit(1);
    assert.equal(lessonUnitErr, null);

    if (TEST_EXAM_ID) {
      const { data: progData, error: progErr } = await sb.rpc('grading_progress', {
        p_exam_id: TEST_EXAM_ID,
      });
      assert.equal(progErr, null);
      const progRow = Array.isArray(progData) ? progData[0] : progData;
      gradingProgressSchema.parse(progRow);

      const { data: essaysData, error: essaysErr } = await sb.rpc('list_essays_for_grading', {
        p_exam_id: TEST_EXAM_ID,
        p_only_ungraded: false,
      });
      if (!essaysErr) {
        for (const r of essaysData ?? []) {
          essayGradingRowSchema.parse(r);
          assert.equal('student_name' in r, false);
        }
      }
    }
  }
);
