import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (error: string, status: number) => Response.json({ error }, { status, headers });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return reply('METHOD_NOT_ALLOWED', 405);
  const authorization = request.headers.get('Authorization');
  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization?.startsWith('Bearer ') || !url || !anon || !service) return reply('UNAUTHORIZED', 401);
  const caller = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
  const { data: role, error: roleError } = await caller.rpc('shop_admin_current_role');
  if (roleError || role !== 'owner') return reply('OWNER_REQUIRED', 403);
  const body = await request.json().catch(() => null);
  const target = body?.user_id;
  const action = body?.action;
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (typeof target !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target) ||
      !['block', 'unblock', 'remove_avatar'].includes(action) || (action === 'block' && (reason.length < 3 || reason.length > 1000))) {
    return reply('INVALID_REQUEST', 400);
  }
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: targetUser, error: userError } = await admin.auth.admin.getUserById(target);
  if (userError || !targetUser.user) return reply('CUSTOMER_NOT_FOUND', 404);
  // Use the owner-checked RPC instead of direct table reads. Shop tables may
  // deliberately deny direct access even to the API service role.
  const { data: matches, error: lookupError } = await caller.rpc('shop_admin_find_moderation_customers', { p_search: target });
  if (lookupError) return reply('CUSTOMER_LOOKUP_FAILED', 500);
  const profile = Array.isArray(matches) ? matches.find((entry) => entry.user_id === target) : null;
  if (!profile || profile.protected || targetUser.user.email?.toLowerCase() === 'lezzetialaborek@gmail.com') {
    return reply('PROTECTED_ACCOUNT', 403);
  }
  if (action === 'block') {
    const { error: recordError } = await admin.from('customer_moderation_blocks').upsert({ user_id: target, reason, blocked_at: new Date().toISOString() });
    if (recordError) return reply('BLOCK_FAILED', 500);
    const { error } = await admin.auth.admin.updateUserById(target, { ban_duration: '876000h' });
    if (error) return reply('AUTH_BLOCK_FAILED', 500);
  } else if (action === 'unblock') {
    const { error } = await admin.auth.admin.updateUserById(target, { ban_duration: 'none' });
    if (error) return reply('AUTH_UNBLOCK_FAILED', 500);
    const { error: recordError } = await admin.from('customer_moderation_blocks').delete().eq('user_id', target);
    if (recordError) return reply('UNBLOCK_FAILED', 500);
  } else {
    const bucket = admin.storage.from('customer-avatars');
    const { data: files, error: listError } = await bucket.list(target, { search: 'avatar', limit: 100 });
    if (listError) return reply('AVATAR_LOOKUP_FAILED', 500);
    if (files?.some(file => file.name === 'avatar')) {
      const { error } = await bucket.remove([target + '/avatar']);
      if (error) return reply('AVATAR_REMOVAL_FAILED', 500);
    }
    const { error } = await admin.from('customer_profiles').update({ avatar_url: null }).eq('auth_user_id', target);
    if (error) return reply('PROFILE_UPDATE_FAILED', 500);
  }
  return Response.json({ ok: true }, { headers });
});
