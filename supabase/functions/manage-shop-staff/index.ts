import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const respond = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status, headers: corsHeaders });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return respond({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return respond({ error: 'SHOP_ADMIN_REQUIRED' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceRoleKey) return respond({ error: 'SERVER_CONFIGURATION_MISSING' }, 500);

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const adminClient = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return respond({ error: 'SHOP_ADMIN_REQUIRED' }, 401);

  const { data: callerAdmin, error: roleError } = await adminClient
    .from('shop_admins').select('role').eq('user_id', caller.id).maybeSingle();
  if (roleError || !callerAdmin) return respond({ error: 'SHOP_ADMIN_REQUIRED' }, 403);
  if (callerAdmin.role !== 'owner' && callerAdmin.role !== 'manager') {
    return respond({ error: 'SHOP_STAFF_MANAGEMENT_REQUIRED' }, 403);
  }

  let payload: { action?: string; email?: string; role?: string; user_id?: string };
  try { payload = await request.json(); } catch { return respond({ error: 'INVALID_REQUEST' }, 400); }

  if (payload.action === 'add') {
    const email = payload.email?.trim().toLowerCase();
    const role = payload.role;
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return respond({ error: 'INVALID_EMAIL' }, 400);
    if (role !== 'staff' && role !== 'manager') return respond({ error: 'INVALID_ROLE' }, 400);
    if (callerAdmin.role === 'manager' && role !== 'staff') return respond({ error: 'MANAGER_CAN_ONLY_ADD_STAFF' }, 403);

    let existingUser: { id: string; email?: string } | null = null;
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return respond({ error: 'AUTH_USER_LOOKUP_FAILED' }, 500);
      existingUser = data.users.find((candidate) => candidate.email?.toLowerCase() === email) ?? null;
      if (existingUser || data.users.length < 1000) break;
    }

    let authUser = existingUser;
    let invited = false;
    if (!authUser) {
      const redirectTo = Deno.env.get('STAFF_INVITE_REDIRECT_URL') ?? 'lezzetiala://auth/callback?flow=staff-invite';
      const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error || !data.user) return respond({ error: error?.message.includes('already') ? 'AUTH_USER_ALREADY_EXISTS' : 'INVITATION_FAILED' }, 400);
      authUser = data.user;
      invited = true;
    }

    const { error: insertError } = await adminClient.from('shop_admins').insert({
      user_id: authUser.id,
      email: authUser.email ?? email,
      role,
    });
    if (insertError) return respond({ error: insertError.code === '23505' ? 'STAFF_ALREADY_EXISTS' : 'STAFF_ADD_FAILED' }, 400);
    return respond({ added: true, invited, user_id: authUser.id, role }, 200);
  }

  if (payload.action === 'remove') {
    const userId = payload.user_id;
    if (!userId || userId === caller.id) return respond({ error: 'CANNOT_REMOVE_SELF' }, 400);
    const { data: target, error: targetError } = await adminClient
      .from('shop_admins').select('role').eq('user_id', userId).maybeSingle();
    if (targetError || !target) return respond({ error: 'STAFF_NOT_FOUND' }, 404);
    if (target.role === 'owner') return respond({ error: 'OWNER_CANNOT_BE_REMOVED' }, 403);
    if (callerAdmin.role === 'manager' && target.role !== 'staff') return respond({ error: 'MANAGER_CAN_ONLY_REMOVE_STAFF' }, 403);

    // Removing only the shop role preserves a separate customer account/session.
    const { error } = await adminClient.from('shop_admins').delete().eq('user_id', userId);
    if (error) return respond({ error: 'STAFF_REMOVE_FAILED' }, 500);
    return respond({ removed: true }, 200);
  }

  if (payload.action === 'set-role') {
    if (callerAdmin.role !== 'owner') return respond({ error: 'OWNER_ROLE_CHANGE_REQUIRED' }, 403);
    const userId = payload.user_id;
    const role = payload.role;
    if (!userId || (role !== 'staff' && role !== 'manager')) return respond({ error: 'INVALID_ROLE_CHANGE' }, 400);
    const { data: target, error: targetError } = await adminClient
      .from('shop_admins').select('role').eq('user_id', userId).maybeSingle();
    if (targetError || !target) return respond({ error: 'STAFF_NOT_FOUND' }, 404);
    if (target.role === 'owner') return respond({ error: 'OWNER_ROLE_PROTECTED' }, 403);

    const { error } = await adminClient.from('shop_admins').update({ role }).eq('user_id', userId);
    if (error) return respond({ error: 'STAFF_ROLE_UPDATE_FAILED' }, 500);
    return respond({ updated: true, role }, 200);
  }

  return respond({ error: 'INVALID_ACTION' }, 400);
});
