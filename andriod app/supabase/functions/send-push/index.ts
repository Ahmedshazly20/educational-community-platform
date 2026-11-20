import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.48.1';

interface WebhookPayload {
  type?: 'INSERT' | 'UPDATE' | 'DELETE';
  table?: string;
  schema?: string;
  record?: {
    id: string;
    user_id: string;
    kind: string;
    title: string;
    body: string;
    data?: Record<string, unknown> | null;
  };
}

export async function handleSendPush(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  const expectedSecret = Deno.env.get('WEBHOOK_SECRET') || '';
  const providedSecret = req.headers.get('x-webhook-secret') || '';

  if (!expectedSecret || providedSecret !== expectedSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized: invalid webhook secret' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let payload: WebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), { status: 400 });
  }

  const record = payload.record;
  if (!record || !record.user_id || !record.id) {
    return new Response(JSON.stringify({ message: 'Ignored: no valid notification record' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server misconfiguration' }), { status: 500 });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  // Fetch active tokens for recipient
  const { data: tokens, error: tokensError } = await adminClient
    .from('push_tokens')
    .select('id,token')
    .eq('user_id', record.user_id)
    .eq('platform', 'android');

  if (tokensError) {
    return new Response(JSON.stringify({ error: tokensError.message }), { status: 500 });
  }

  if (!tokens || tokens.length === 0) {
    return new Response(JSON.stringify({ message: 'No registered push tokens for user' }), {
      status: 200,
    });
  }

  const messages = tokens.map((t) => ({
    to: t.token,
    title: record.title,
    body: record.body,
    data: {
      kind: record.kind,
      notification_id: record.id,
      ...(record.data || {}),
    },
    channelId: 'default',
    sound: 'default',
    priority: 'high',
  }));

  // Batch in slices of 100 per Expo documentation
  const BATCH_SIZE = 100;
  const invalidTokensToDelete: string[] = [];

  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    const chunk = messages.slice(i, i + BATCH_SIZE);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (expoAccessToken) {
      headers.Authorization = `Bearer ${expoAccessToken}`;
    }

    try {
      const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(chunk),
      });

      if (!expoRes.ok) {
        continue;
      }

      const expoData = await expoRes.json();
      if (Array.isArray(expoData.data)) {
        expoData.data.forEach((ticket: any, index: number) => {
          if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
            const tokenRecord = tokens[i + index];
            if (tokenRecord) {
              invalidTokensToDelete.push(tokenRecord.token);
            }
          }
        });
      }
    } catch {
      // Network retry handled by Supabase webhook retry mechanism
    }
  }

  // Clean up unregistered device tokens
  if (invalidTokensToDelete.length > 0) {
    await adminClient
      .from('push_tokens')
      .delete()
      .in('token', invalidTokensToDelete);
  }

  return new Response(
    JSON.stringify({
      success: true,
      sent_count: messages.length,
      invalid_tokens_removed: invalidTokensToDelete.length,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

if (import.meta.main) {
  Deno.serve(handleSendPush);
}
