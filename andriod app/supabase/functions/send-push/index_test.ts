import { handleSendPush } from './index.ts';

Deno.test('send-push: rejects unauthorized webhook secret with 401', async () => {
  Deno.env.set('WEBHOOK_SECRET', 'super-secret-123');

  const req = new Request('http://localhost/send-push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-webhook-secret': 'wrong-secret',
    },
    body: JSON.stringify({
      type: 'INSERT',
      record: { id: 'notif-1', user_id: 'user-1', title: 'Test', body: 'Test', kind: 'announcement' },
    }),
  });

  const res = await handleSendPush(req);
  if (res.status !== 401) {
    throw new Error(`Expected 401, got ${res.status}`);
  }
});

Deno.test('send-push: accepts matching webhook secret header', async () => {
  Deno.env.set('WEBHOOK_SECRET', 'super-secret-123');
  Deno.env.set('SUPABASE_URL', 'https://mock.supabase.co');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'mock-service-role');

  const req = new Request('http://localhost/send-push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-webhook-secret': 'super-secret-123',
    },
    body: JSON.stringify({
      type: 'INSERT',
      record: { id: 'notif-1', user_id: 'user-1', title: 'Test', body: 'Test', kind: 'announcement' },
    }),
  });

  // Since it calls Supabase mock, it will respond (either 200 or 500 depending on network mock)
  const res = await handleSendPush(req);
  if (res.status === 401) {
    throw new Error('Should not be 401 with matching secret');
  }
});
