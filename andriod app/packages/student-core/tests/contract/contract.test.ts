import { createClient } from '@supabase/supabase-js';
import { SupabaseStudentApi } from '../../src/api/supabase/supabase-adapter';

const TEST_URL = process.env.TEST_SUPABASE_URL;
const TEST_ANON_KEY = process.env.TEST_SUPABASE_ANON_KEY;

const describeContract = TEST_URL && TEST_ANON_KEY ? describe : describe.skip;

describeContract('Supabase Student Contract Tests (§14 & N1)', () => {
  let api: SupabaseStudentApi;

  beforeAll(() => {
    const client = createClient(TEST_URL!, TEST_ANON_KEY!);
    api = new SupabaseStudentApi(client);
  });

  it('verifies connection and reference data retrieval', async () => {
    const ref = await api.getReferenceData();
    expect(ref.governorates.length).toBeGreaterThan(0);
    expect(ref.stages.length).toBeGreaterThan(0);
    expect(ref.tracks.length).toBeGreaterThan(0);
  });
});

if (!TEST_URL || !TEST_ANON_KEY) {
  describe('Supabase Student Contract Tests (Skipped Notice)', () => {
    it('skips live contract tests when TEST_SUPABASE_URL or TEST_SUPABASE_ANON_KEY is unset', () => {
      console.log('Contract tests skipped: TEST_SUPABASE_URL and TEST_SUPABASE_ANON_KEY environment variables not provided. Documented in TEST_REPORT.md.');
      expect(true).toBe(true);
    });
  });
}
