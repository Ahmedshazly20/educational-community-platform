import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FORBIDDEN_CLIENT_SELECT_COLUMNS,
  SCHEMA_BUCKETS,
  SCHEMA_RPCS,
  SCHEMA_TABLES,
  SCHEMA_VIEWS,
} from '../../src/data/schema-map';

const SUPABASE_ADAPTER_PATH = path.resolve(
  process.cwd(),
  'src/data/supabase/supabase-api.ts'
);

test('Supabase adapter uses ONLY tables, views, columns, RPCs, args, and buckets from schema-map.ts', () => {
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

    assert.ok(allowedCols, `Unknown table/view "${tableOrView}" in supabase-api.ts`);

    let selectStr = '';
    if (rawSelectArg.startsWith("'") || rawSelectArg.startsWith('"')) {
      selectStr = rawSelectArg.slice(1, -1);
    } else if (constStrings.has(rawSelectArg)) {
      selectStr = constStrings.get(rawSelectArg)!;
    }

    assert.ok(selectStr.length > 0, `Could not resolve select columns for "${tableOrView}"`);
    assert.ok(!selectStr.includes('*'), `Forbidden select('*') on "${tableOrView}"`);

    const cols = selectStr.split(',').map((c) => c.trim());
    for (const col of cols) {
      assert.ok(
        allowedCols.includes(col),
        `Unknown column "${col}" selected on "${tableOrView}"`
      );
      if (tableOrView === 'quick_questions' || tableOrView === 'v_quick_question_options') {
        assert.ok(
          !(FORBIDDEN_CLIENT_SELECT_COLUMNS as readonly string[]).includes(col),
          `Forbidden column "${col}" selected on "${tableOrView}"`
        );
      }
    }
  }

  // 2. Check every .rpc('name', { ... })
  const rpcRegex = /\.rpc\(\s*['"]([^'"]+)['"]\s*(?:,\s*\{([^}]*)\})?/g;
  for (const match of src.matchAll(rpcRegex)) {
    const rpcName = match[1];
    const allowedArgs = (SCHEMA_RPCS as Record<string, readonly string[]>)[rpcName];
    assert.ok(allowedArgs, `Unknown RPC "${rpcName}" in supabase-api.ts`);

    if (match[2]) {
      const argKeys = match[2]
        .split(',')
        .map((line) => line.split(':')[0]?.trim())
        .filter((k) => k && k.length > 0);
      for (const key of argKeys) {
        assert.ok(
          allowedArgs.includes(key),
          `Unknown argument "${key}" passed to RPC "${rpcName}"`
        );
      }
    }
  }

  // 3. Check every .storage.from('bucket')
  const storageRegex = /\.storage\s*\.from\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const match of src.matchAll(storageRegex)) {
    const bucket = match[1];
    assert.ok(
      (SCHEMA_BUCKETS as readonly string[]).includes(bucket),
      `Unknown storage bucket "${bucket}" in supabase-api.ts`
    );
  }
});
