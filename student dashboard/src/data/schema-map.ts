/**
 * Authoritative Database Schema Map (frozen schema reference).
 * Every table, view, column, RPC, RPC argument, storage bucket, and enum
 * referenced by the Supabase adapter MUST appear here.
 */

export const SCHEMA_TABLES = {
  governorates: ['id', 'name_ar', 'is_active'],
  administrations: ['id', 'governorate_id', 'name_ar', 'is_active'],
  stages: ['id', 'name_ar', 'sort_order', 'is_active'],
  tracks: ['id', 'stage_id', 'name_ar', 'sort_order', 'is_active'],
  terms: ['id', 'name_ar', 'sort_order', 'access_ends_at', 'is_active'],
  courses: ['id', 'name_ar', 'icon_key', 'is_active'],
  track_courses: ['id', 'track_id', 'course_id', 'sort_order'],
  profiles: [
    'id',
    'phone',
    'full_name',
    'governorate_id',
    'administration_id',
    'track_id',
    'guardian_phone',
    'trial_ends_at',
    'is_blocked',
    'created_at',
  ],
  subscriptions: [
    'id',
    'student_id',
    'track_id',
    'term_id',
    'status',
    'starts_at',
    'ends_at',
    'created_at',
  ],
  plans: ['id', 'track_id', 'term_id', 'price_egp', 'is_active'],
  lessons: ['id', 'course_id', 'term_id', 'title', 'summary', 'sort_order', 'status'],
  lesson_items: [
    'id',
    'lesson_id',
    'item_type',
    'title',
    'sort_order',
    'body_html',
    'link_url',
    'link_kind',
    'android_only',
  ],
  item_progress: ['id', 'student_id', 'item_id', 'status', 'opened_at', 'completed_at'],
  quick_questions: ['id', 'item_id', 'prompt', 'sort_order'],
  quick_answers: [
    'id',
    'student_id',
    'question_id',
    'selected_option_id',
    'is_correct',
    'attempts_count',
    'first_attempt_correct',
    'answered_at',
  ],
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
    'reject_reason',
    'created_at',
    'reviewed_at',
  ],
  notifications: ['id', 'student_id', 'kind', 'title', 'body', 'data', 'read_at', 'created_at'],
  year_end_reports: ['id', 'student_id', 'academic_year', 'pdf_path', 'generated_at', 'details_deleted_at'],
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

export const FORBIDDEN_CLIENT_SELECT_COLUMNS = ['explanation', 'is_correct'] as const;
