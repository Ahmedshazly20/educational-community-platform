# Architecture & Engineering Decisions (`docs/DECISIONS.md`)

1. **Runtime Environment Adaptation (React + Vite SPA)**:
   - The execution prompt was originally authored for a Next.js App Router monorepo (`apps/student-web`), whereas the active runtime environment is a React 19 + Vite 8 + Tailwind CSS v4 SPA (`port 3000`).
   - All student-facing routes, guards (`AuthGate`, `StaffGate`, `BlockedGate`, `SessionGuard`), Arabic/RTL typography (`IBM Plex Sans Arabic`), strict TypeScript (`strict: true`), TanStack Query, React Hook Form + Zod, DOMPurify, Zustand, and dual `StudentApi` adapters (`mock` + `supabase`) were implemented faithfully within this Vite SPA runtime.

2. **Environment Variable Prefixing**:
   - Client environment variables use `VITE_*` (`VITE_DATA_MODE`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ANDROID_APP_URL`, `VITE_SUPPORT_WHATSAPP`, `VITE_PAYMENT_INSTRUCTIONS`) as required by Vite.

3. **Zero-Runtime-Overhead Unit Testing (`tsx --test`)**:
   - Unit and integration tests run via `tsx --test tests/unit/*.test.ts` using Node's built-in `node:test` and `node:assert/strict` runners, avoiding Vite 8 peer-dependency conflicts while verifying TypeScript modules directly.

4. **Strict Separation of UI and Data Adapters**:
   - UI components never import `@supabase/supabase-js` or call Supabase directly; all reads/writes flow through `useStudentApi()` (`StudentApi` interface).
   - `tests/unit/schema-map.test.ts` enforces that `src/data/supabase/supabase-api.ts` references only identifiers declared in `src/data/schema-map.ts`.
