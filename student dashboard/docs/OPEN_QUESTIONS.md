# Open Questions (`docs/OPEN_QUESTIONS.md`)

1. **`06_SCHEMA_COLUMNS.md` Attachment Verification**:
   - The prompt references `06_SCHEMA_COLUMNS.md` for exact column names; in this workspace, only the execution prompt was attached. `src/data/schema-map.ts` was derived strictly from every table, view, RPC, argument, and bucket defined in §14 and §15 of the execution prompt. Before enabling `VITE_DATA_MODE=supabase` against production, diff `src/data/schema-map.ts` against the live Postgres `information_schema` / `06_SCHEMA_COLUMNS.md`.

2. **Year-End Reports Bucket Name**:
   - Once a storage bucket (e.g. `year-end-reports`) is provisioned in Supabase, wire `SupabaseStudentApi.getReportUrl(pdfPath)` to create a short-lived signed URL and add the bucket to `SCHEMA_BUCKETS` in `src/data/schema-map.ts`.

3. **Article `content-media` Image Host**:
   - `sanitizeRichHtml` restricts `<img>` tags to `https:` URLs under `<VITE_SUPABASE_URL>/storage/v1/object/public/content-media/` (plus local `/assets/`). Confirm if any additional CDN domain is used for lesson diagrams.
