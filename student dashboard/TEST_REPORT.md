# Test Report — "مجتمع ثانوية عامة" Student Web Platform

## Summary
- **Build & Typecheck**: Verified via `npm run lint` (`tsc --noEmit` with `strict: true`) and `npm run build` (`vite build`).
- **Unit & Mock Integration Tests**: Executed via `npm test` (`tsx --test tests/unit/*.test.ts`).
- **Contract Tests (Live Supabase)**: Skipped — no `TEST_SUPABASE_URL` / `TEST_SUPABASE_ANON_KEY` test project configured in this sandbox; adapter verified statically via `tests/unit/schema-map.test.ts`.

## Verification Matrix
| Area / IDs | Scope | Status | Notes |
|---|---|---|---|
| A1–A11 (Public & Sign-up) | Landing, SEO/RTL, auth redirect, signup validation, dependent administrations, active tracks, repeat-trial check | PASS | Verified in `tests/unit/validators.test.ts`, `tests/unit/mock-api.test.ts`, and interactive UI components |
| B1–B8 (Login & Session) | Login errors, staff rejection (`NOT_A_STUDENT`), `SessionGuard` replacement dialog, logout cache clear, `/forgot` WhatsApp, `sanitizeNextPath`, `device_id` fallback | PASS | Verified in `tests/unit/mock-api.test.ts`, `tests/unit/validators.test.ts`, `src/components/layout/AppShell.tsx` |
| C1–C9 (Access Control) | Trial days, expired state, locked-term zero lesson queries (`enabled: isTermOpen`), blocked screen, term-only subscriptions (zero per-subject pricing) | PASS | Verified in `tests/unit/access.test.ts` and `tests/unit/mock-api.test.ts` |
| D1–D12 (Learning & Quick Questions) | Track courses, term tabs, draft exclusion, DOMPurify sanitization, document links, Android-only video URL suppression, quick questions without `explanation` leak, progress non-regression | PASS | Verified in `tests/unit/mock-api.test.ts`, `tests/unit/schema-map.test.ts`, `src/lib/sanitize.ts` |
| E1–E11 (Subscription & Payments) | Per-term plans, `access_ends_at` check, read-only amount, sender phone + proof validation (jpeg/png/webp <= 5MB), `<uid>/` upload + rollback on RPC error, `PENDING_REQUEST_EXISTS` | PASS | Verified in `tests/unit/mock-api.test.ts` and `SubscribePage.tsx` / `PaymentsPage.tsx` |
| F1–F6 (Exams List) | Audience by governorate/track, phase grouping, `ServerClock` countdowns, 30s + `starts_at` refresh, paywall CTA | PASS | Verified in `tests/unit/server-clock.test.ts` and `ExamsListPage.tsx` |
| G1–G23 (Exam Attempt Engine) | Deterministic shuffle (essay last), zero `is_correct`, instant MCQ + clear, 800ms debounced + blur essay, 20k cap, `AnswerQueue` offline flush, heartbeat, zero-time auto-submit, keyboard nav, `beforeunload` guard | PASS | Verified in `tests/unit/answer-queue.test.ts`, `tests/unit/mock-api.test.ts`, `ExamAttemptPage.tsx` |
| H1–H6 (Results) | Gated on admin approval AND all sessions ended, 1-decimal `%`, zero per-question breakdown | PASS | Verified in `tests/unit/mock-api.test.ts` and `ResultsPage.tsx` |
| I1–I7 (Notifications, Profile, Report) | Pagination (20), 60s polling, mark one/all read, unknown kinds, editable `full_name`/`guardian_phone` only, conditional `/app/report` + `NOT_WIRED` | PASS | Verified in `tests/unit/mock-api.test.ts` and corresponding pages |
| J1–J15 (Security & Schema Map) | Static scan of `supabase-api.ts` against `schema-map.ts`, no `select('*')`, no `explanation`/`is_correct` selection | PASS (Contract Skipped) | `tests/unit/schema-map.test.ts` passes; live Supabase contract suite awaiting `TEST_SUPABASE_URL` |
