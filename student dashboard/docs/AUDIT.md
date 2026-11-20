# Audit Report — Student Web Platform ("مجتمع ثانوية عامة")

## Workspace State Before Implementation
- **Initial State**: Blank React + Vite + Tailwind CSS v4 + TypeScript starter (`src/App.tsx` returned an empty `<div></div>`, no routing, no Supabase integration, no Arabic/RTL configuration).
- **Decision**: Full ground-up build inside the active Vite + React + TypeScript runtime, structured cleanly into modular layers (`src/i18n`, `src/lib`, `src/data`, `src/features`, `src/components`, `src/pages`, `tests/unit`).

## Components Built (Status: Active & Verified)
1. **Foundations & Security**: `src/data/schema-map.ts`, `src/lib/errors.ts`, `src/lib/access.ts`, `src/lib/server-clock.ts`, `src/lib/answer-queue.ts`, `src/lib/sanitize.ts`, `src/lib/device.ts`, `src/lib/format.ts`.
2. **Dual Data Adapters**: `src/data/supabase/supabase-api.ts` (real Supabase adapter strictly verified against `schema-map.ts`) and `src/data/mock/mock-api.ts` (full-fidelity mock backend with §20 seed data and `window.__mock` hooks).
3. **Public Routes**: `/`, `/signup`, `/login`, `/forgot`, `/terms`, `/privacy`, `*` (404).
4. **Protected Student Routes**: `/app`, `/app/courses`, `/app/courses/:courseId`, `/app/lessons/:lessonId`, `/app/exams`, `/app/exams/:examId`, `/app/exams/:examId/attempt`, `/app/results`, `/app/subscribe`, `/app/payments`, `/app/notifications`, `/app/profile`, `/app/report`.
