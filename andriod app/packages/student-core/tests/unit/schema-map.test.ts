import fs from 'node:fs';
import path from 'node:path';
import {
  FORBIDDEN_CLIENT_SELECT_COLUMNS,
  SCHEMA_BUCKETS,
  SCHEMA_RPCS,
  SCHEMA_TABLES,
  SCHEMA_VIEWS,
} from '../../src/lib/schema-map';

const SUPABASE_ADAPTER_PATH = path.resolve(
  __dirname,
  '../../src/api/supabase/supabase-adapter.ts'
);

describe('Schema Map Integrity (K5)', () => {
  it('Supabase adapter uses ONLY tables, views, columns, RPCs, args, and buckets from schema-map.ts', () => {
    const src = fs.readFileSync(SUPABASE_ADAPTER_PATH, 'utf8');

    // Resolve constant select column strings
    const constStrings = new Map<string, string>();
    const constRegex = /const\s+([A-Z0-9_]+)\s*=\s*(?:\n\s*)?['"`]([^'"`]+)['"`]/g;
    for (const match of src.matchAll(constRegex)) {
      constStrings.set(match[1], match[2]);
    }

    // 1. Check every .from('table').select(...)
    const fromSelectRegex =
      /\.from\(\s*['"]([^'"]+)['"]\s*\)(?:\s*\.\w+\([^)]*\))*\s*\.\s*select\(\s*(['"][^'"]+['"]|[A-Z0-9_]+)/g;
    for (const match of src.matchAll(fromSelectRegex)) {
      const tableOrView = match[1];
      const rawSelectArg = match[2].trim();

      const allowedCols: readonly string[] | undefined =
        (SCHEMA_TABLES as Record<string, readonly string[]>)[tableOrView] ??
        (SCHEMA_VIEWS as Record<string, readonly string[]>)[tableOrView];

      expect(allowedCols).toBeDefined();

      let selectStr = '';
      if (rawSelectArg.startsWith("'") || rawSelectArg.startsWith('"')) {
        selectStr = rawSelectArg.slice(1, -1);
      } else if (constStrings.has(rawSelectArg)) {
        selectStr = constStrings.get(rawSelectArg)!;
      }

      expect(selectStr.length).toBeGreaterThan(0);
      expect(selectStr.includes('*')).toBe(false);

      // Strip nested relation selects like `courses!inner(...)` before validating parent table columns
      // But validate the nested table & columns too!
      const nestedRegex = /([a-zA-Z0-9_]+)(?:!\w+)?\(([^)]+)\)/g;
      let cleanSelectStr = selectStr;
      for (const nestedMatch of selectStr.matchAll(nestedRegex)) {
        const nestedTable = nestedMatch[1];
        const nestedColsStr = nestedMatch[2];
        cleanSelectStr = cleanSelectStr.replace(nestedMatch[0], '');

        const nestedAllowedCols: readonly string[] | undefined =
          (SCHEMA_TABLES as Record<string, readonly string[]>)[nestedTable] ??
          (SCHEMA_VIEWS as Record<string, readonly string[]>)[nestedTable];
        expect(nestedAllowedCols).toBeDefined();

        const nestedCols = nestedColsStr.split(',').map((c) => c.trim());
        for (const nc of nestedCols) {
          if (!nc) continue;
          expect((nestedAllowedCols as readonly string[]).includes(nc)).toBe(true);
        }
      }

      const cols = cleanSelectStr.split(',').map((c) => c.trim()).filter(Boolean);
      for (const col of cols) {
        expect((allowedCols as readonly string[]).includes(col)).toBe(true);
        if (tableOrView === 'quick_questions' || tableOrView === 'v_quick_question_options') {
          expect(
            (FORBIDDEN_CLIENT_SELECT_COLUMNS as readonly string[]).includes(col as any)
          ).toBe(false);
        }
      }
    }

    // 2. Check every .rpc('name', { ... })
    const rpcRegex = /\.rpc\(\s*['"]([^'"]+)['"]\s*(?:,\s*\{([^}]*)\})?/g;
    for (const match of src.matchAll(rpcRegex)) {
      const rpcName = match[1];
      const allowedArgs = (SCHEMA_RPCS as Record<string, readonly string[]>)[rpcName];
      expect(allowedArgs).toBeDefined();

      if (match[2]) {
        const argKeys = match[2]
          .split(',')
          .map((line) => line.split(':')[0]?.trim())
          .filter((k) => k && k.length > 0);
        for (const key of argKeys) {
          expect((allowedArgs as readonly string[]).includes(key)).toBe(true);
        }
      }
    }

    // 3. Check every .storage.from('bucket')
    const storageRegex = /\.storage\s*\.from\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const match of src.matchAll(storageRegex)) {
      const bucket = match[1];
      expect((SCHEMA_BUCKETS as readonly string[]).includes(bucket as any)).toBe(true);
    }
  });
});
