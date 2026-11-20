import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.48.1';

const EXPO_TOKEN_REGEX = /^ExponentPushToken\[[a-zA-Z0-9_\-\.]+\]$/;

export async function handleClaimPushToken(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server misconfiguration' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify caller JWT
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();

  if (userError || !user) {
    return new Response(JSON.stringify({ error: 'Invalid authentication' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: { token?: string; action?: 'claim' | 'release' };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const token = body.token?.trim();
  const action = body.action || 'claim';

  if (!token || !EXPO_TOKEN_REGEX.test(token)) {
    return new Response(JSON.stringify({ error: 'Invalid Expo push token format' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  if (action === 'release') {
    // Delete caller's row for this token
    const { error } = await adminClient
      .from('push_tokens')
      .delete()
      .eq('user_id', user.id)
      .eq('token', token);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ success: true, action: 'released' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Claim: Delete token if assigned to any other user (handling shared devices)
  const { error: delError } = await adminClient
    .from('push_tokens')
    .delete()
    .eq('token', token)
    .neq('user_id', user.id);

  if (delError) {
    return new Response(JSON.stringify({ error: delError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Upsert token for current user
  const { error: upsertError } = await adminClient
    .from('push_tokens')
    .upsert(
      {
        user_id: user.id,
        token,
        platform: 'android',
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'token' }
    );

  if (upsertError) {
    return new Response(JSON.stringify({ error: upsertError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ success: true, action: 'claimed' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

if (import.meta.main) {
  Deno.serve(handleClaimPushToken);
}
