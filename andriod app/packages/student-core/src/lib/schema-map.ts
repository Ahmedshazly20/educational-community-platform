/**
 * Authoritative Database Schema Map (frozen schema reference).
 * Derived strictly from 06_SCHEMA_COLUMNS.md / schemaContract.ts.
 * Every table, view, column, RPC, RPC argument, storage bucket, and enum
 * referenced by any Supabase query MUST exist here.
 */

export const SCHEMA_TABLES = {
  governorates: ['id', 'name_ar', 'sort_order'],
  administrations: ['id', 'governorate_id', 'name_ar', 'is_active'],
  stages: ['id', 'name_ar', 'sort_order'],
  tracks: ['id', 'stage_id', 'name_ar', 'is_active', 'sort_order'],
  terms: ['id', 'name_ar', 'sort_order', 'access_ends_at'],
  courses: ['id', 'name_ar', 'icon_key', 'sort_order', 'is_active'],
  track_courses: ['track_id', 'course_id', 'sort_order'],
  profiles: [
    'id',
    'full_name',
    'phone',
    'guardian_phone',
    'governorate_id',
    'administration_id',
    'track_id',
    'is_blocked',
    'blocked_reason',
    'trial_started_at',
    'trial_ends_at',
    'android_device_id',
    'created_at',
    'updated_at',
  ],
  subscriptions: [
    'id',
    'student_id',
    'track_id',
    'term_id',
    'plan_id',
    'payment_request_id',
    'price_paid_egp',
    'starts_at',
    'ends_at',
    'status',
    'note',
    'created_by',
    'created_at',
  ],
  plans: ['id', 'track_id', 'term_id', 'price_egp', 'is_active', 'created_at', 'updated_at'],
  lessons: [
    'id',
    'course_id',
    'term_id',
    'title',
    'summary',
    'sort_order',
    'status',
    'published_at',
    'created_by',
    'created_at',
    'updated_at',
  ],
  lesson_items: [
    'id',
    'lesson_id',
    'item_type',
    'title',
    'sort_order',
    'body_json',
    'body_html',
    'url',
    'link_kind',
    'android_only',
    'created_at',
    'updated_at',
  ],
  item_progress: ['student_id', 'item_id', 'status', 'completed_at', 'updated_at'],
  quick_questions: ['id', 'item_id', 'prompt', 'explanation', 'sort_order', 'created_at'],
  quick_answers: ['student_id', 'question_id', 'option_id', 'is_correct', 'attempts', 'answered_at'],
  payment_requests: [
    'id',
    'student_id',
    'track_id',
    'term_id',
    'plan_id',
    'amount_egp',
    'sender_phone',
    'proof_path',
    'status',
    'reviewed_by',
    'reviewed_at',
    'reject_reason',
    'created_at',
  ],
  notifications: ['id', 'user_id', 'kind', 'title', 'body', 'data', 'read_at', 'created_at'],
  push_tokens: ['id', 'user_id', 'token', 'platform', 'created_at', 'last_seen_at'],
  year_end_reports: ['id', 'student_id', 'academic_year', 'pdf_path', 'generated_at', 'details_deleted_at'],
  trial_claims: ['id', 'phone', 'device_id', 'created_at'],
} as const;

export const SCHEMA_VIEWS = {
  v_quick_question_options: ['id', 'question_id', 'text', 'sort_order'],
} as const;

export const SCHEMA_RPCS = {
  register_session: ['p_device_id', 'p_platform'],
  session_is_current: [],
  mark_item_progress: ['p_item_id', 'p_status'],
  answer_quick_question: ['p_question_id', 'p_option_id'],
  create_payment_request: ['p_term_id', 'p_sender_phone', 'p_proof_path'],
  my_exams: [],
  start_attempt: ['p_exam_id'],
  get_attempt_paper: ['p_attempt_id'],
  save_answer: ['p_attempt_id', 'p_question_id', 'p_option_id', 'p_text'],
  attempt_heartbeat: ['p_attempt_id'],
  submit_attempt: ['p_attempt_id'],
  my_results: [],
} as const;

export const SCHEMA_BUCKETS = ['payment-proofs', 'content-media'] as const;

export const SCHEMA_ENUMS = {
  item_type: ['article', 'link', 'quick_questions'],
  link_kind: ['document', 'video'],
  lesson_status: ['draft', 'published', 'archived'],
  subscription_status: ['active', 'expired', 'cancelled'],
  payment_status: ['pending', 'approved', 'rejected'],
  exam_phase: ['upcoming', 'open', 'in_progress', 'submitted', 'missed'],
  question_type: ['mcq', 'essay'],
  attempt_status: ['in_progress', 'submitted', 'auto_submitted'],
} as const;

/**
 * Sensitive columns that must NEVER be selected by any student query.
 */
export const FORBIDDEN_CLIENT_SELECT_COLUMNS = ['explanation', 'is_correct'] as const;
