# Schema Gaps & Frozen Database Limitations (`docs/SCHEMA_GAPS.md`)

All items below reflect limitations in the frozen database schema and RLS model. The client does not invent tables, columns, RPCs, or buckets, and documents each gap honestly:

1. **No Self-Service Password Reset**:
   - Login uses derived synthetic emails (`01xxxxxxxxx@students.local`), not real inboxes, and there is no password-reset RPC or Edge Function.
   - **UI Handling**: `/forgot` clearly explains this and provides a prefilled WhatsApp support link (`VITE_SUPPORT_WHATSAPP`).

2. **Immutable Profile Core Fields**:
   - Students are only granted column updates on `profiles(full_name, guardian_phone)`. `phone`, `governorate_id`, `administration_id`, and `track_id` cannot be updated by students.
   - **UI Handling**: Shown read-only on `/app/profile` with a WhatsApp support link to request corrections.

3. **No Payment Method Selection Column**:
   - `payment_requests` stores only `sender_phone` and optional `proof_path` (no payment channel/method enum such as InstaPay vs Vodafone Cash).
   - **UI Handling**: Transfer instructions are rendered from `VITE_PAYMENT_INSTRUCTIONS`.

4. **Pre-Start Exam Metadata Unavailable**:
   - Students have no `SELECT` access on `exams`; only `my_exams()` RPC is available. Consequently, `description`, `question_count`, `total_points`, `late_entry_minutes`, and `disconnect_grace_seconds` are not available before starting an attempt.
   - **UI Handling**: `/app/exams/:examId` displays only `my_exams()` fields and uses generic wording for exam rules without fabricated numbers.

5. **Year-End PDF Storage Bucket Undefined**:
   - `year_end_reports` stores `pdf_path`, but no storage bucket is provisioned/documented for year-end report downloads.
   - **UI Handling**: `StudentApi.getReportUrl(pdfPath)` throws `NOT_WIRED` and `/app/report` displays a clear Arabic notice («تحميل التقرير غير متاح حاليًا»).

6. **`quick_questions.explanation` Column-Level RLS Leak Risk**:
   - Students physically have column read access to `quick_questions.explanation` if selected directly.
   - **Mitigation**: `supabase-api.ts` explicitly selects `id,item_id,prompt,sort_order` only, and `tests/unit/schema-map.test.ts` fails the build if `explanation` or `*` is ever selected on `quick_questions`. Explanation is read solely from `answer_quick_question` RPC responses.

7. **Android-Only Video URLs Readable by RLS**:
   - `lesson_items.link_url` is physically readable via RLS even when `android_only = true`.
   - **Mitigation**: Web UI strictly suppresses `link_url` whenever `android_only === true` and renders an Android-app download card instead.

8. **Web Push & Realtime Not Configured**:
   - Push tokens target Android only; Realtime subscriptions are not enabled.
   - **UI Handling**: Notifications and session guards use controlled polling (30s–60s) and `window` focus listeners.
