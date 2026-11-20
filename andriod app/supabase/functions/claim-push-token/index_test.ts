import { handleClaimPushToken } from './index.ts';

// Test mock setup
Deno.test('claim-push-token: rejects requests without Authorization', async () => {
  const req = new Request('http://localhost/claim-push-token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: 'ExponentPushToken[abc1234567890]', action: 'claim' }),
  });

  const res = await handleClaimPushToken(req);
  if (res.status !== 401) {
    throw new Error(`Expected 401, got ${res.status}`);
  }
});

Deno.test('claim-push-token: rejects invalid Expo token format', async () => {
  // Mock environment
  Deno.env.set('SUPABASE_URL', 'https://mock.supabase.co');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'mock-service-role');
  Deno.env.set('SUPABASE_ANON_KEY', 'mock-anon');

  const req = new Request('http://localhost/claim-push-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer mock-user-token',
    },
    body: JSON.stringify({ token: 'invalid_token_format', action: 'claim' }),
  });

  const res = await handleClaimPushToken(req);
  if (res.status === 200) {
    throw new Error('Should have rejected invalid token');
  }
});
