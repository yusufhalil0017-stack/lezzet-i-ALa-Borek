import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return Response.json({ error: 'METHOD_NOT_ALLOWED' }, { status: 405, headers: corsHeaders });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return Response.json({ error: 'CUSTOMER_SIGN_IN_REQUIRED' }, { status: 401, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return Response.json({ error: 'SERVER_CONFIGURATION_MISSING' }, { status: 500, headers: corsHeaders });
  }

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) {
    return Response.json({ error: 'CUSTOMER_SIGN_IN_REQUIRED' }, { status: 401, headers: corsHeaders });
  }
  if (user.email?.trim().toLowerCase() === 'lezzetialaborek@gmail.com') {
    return Response.json({ error: 'SHOP_OWNER_ACCOUNT_PROTECTED' }, { status: 403, headers: corsHeaders });
  }

  const { data: profile, error: profileError } = await userClient
    .from('customer_profiles').select('id, avatar_url').eq('auth_user_id', user.id).maybeSingle();
  const { data: adminUser, error: adminUserError } = await adminClient.auth.admin.getUserById(user.id);
  const retryingDeletion = adminUser?.user?.app_metadata?.customer_account_deletion_requested === true;
  if (profileError || (!profile && !retryingDeletion)) {
    return Response.json({ error: 'CUSTOMER_PROFILE_NOT_FOUND' }, { status: 403, headers: corsHeaders });
  }
  if (adminUserError || !adminUser.user) {
    return Response.json({ error: 'CUSTOMER_ACCOUNT_NOT_FOUND' }, { status: 404, headers: corsHeaders });
  }

  const { error: markerError } = await adminClient.auth.admin.updateUserById(user.id, {
    app_metadata: { ...adminUser.user.app_metadata, customer_account_deletion_requested: true },
  });
  if (markerError) {
    return Response.json({ error: 'ACCOUNT_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }

  if (profile?.avatar_url) {
    const { error: avatarError } = await adminClient.storage.from('customer-avatars').remove([`${user.id}/avatar`]);
    if (avatarError) {
      return Response.json({ error: 'ACCOUNT_AVATAR_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
    }
    const { error: clearAvatarError } = await adminClient.from('customer_profiles').update({ avatar_url: null }).eq('id', profile.id);
    if (clearAvatarError) {
      return Response.json({ error: 'ACCOUNT_AVATAR_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
    }
  }

  const { error: anonymizeError } = await userClient.rpc('delete_customer_account_data');
  if (anonymizeError) {
    return Response.json({ error: 'ACCOUNT_DATA_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) {
    return Response.json({ error: 'AUTH_ACCOUNT_DELETION_FAILED' }, { status: 500, headers: corsHeaders });
  }

  return Response.json({ deleted: true }, { status: 200, headers: corsHeaders });
});
